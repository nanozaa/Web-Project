import request from 'supertest';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { RoleName } from '@prisma/client';
import { createApp, getJwtSecrets, prisma, requireRole, signAccess } from './app';

const app = createApp();

afterAll(async () => { await prisma.$disconnect(); });

describe('Savoria API', () => {
  it('returns API health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('returns 404 for unknown routes', async () => {
    const res = await request(app).get('/api/v1/not-a-route');
    expect(res.status).toBe(404);
  });

  it('validates registration input', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({ name: 'A', email: 'bad', password: 'short' });
    expect(res.status).toBe(400);
  });

  it('validates login input', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'bad', password: '' });
    expect(res.status).toBe(400);
  });

  it('protects the logout endpoint', async () => {
    const res = await request(app).post('/api/v1/auth/logout');
    expect(res.status).toBe(401);
  });

  it('protects order creation', async () => {
    const res = await request(app).post('/api/v1/orders').send({ items: [] });
    expect(res.status).toBe(401);
  });

  it('disables card payments when Stripe is not configured', async () => {
    const oldSecret = process.env.STRIPE_SECRET_KEY;
    const oldWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_WEBHOOK_SECRET;
    try {
      const res = await request(app).get('/api/v1/payments/config');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ cardPaymentsEnabled: false });
    } finally {
      if (oldSecret === undefined) delete process.env.STRIPE_SECRET_KEY;
      else process.env.STRIPE_SECRET_KEY = oldSecret;
      if (oldWebhookSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
      else process.env.STRIPE_WEBHOOK_SECRET = oldWebhookSecret;
    }
  });

  it('does not create card orders when Stripe is unavailable', async () => {
    const oldSecret = process.env.STRIPE_SECRET_KEY;
    const oldWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_WEBHOOK_SECRET;
    const createSpy = jest.spyOn(prisma.order, 'create');
    try {
      const token = signAccess('customer-1', RoleName.CUSTOMER);
      const res = await request(app).post('/api/v1/orders')
        .set('Authorization', `Bearer ${token}`)
        .send({ items: [{ itemId: 'menu-1', quantity: 1 }], paymentMethod: 'CARD' });
      expect(res.status).toBe(503);
      expect(res.body.message).toMatch(/choose cash/i);
      expect(createSpy).not.toHaveBeenCalled();
    } finally {
      createSpy.mockRestore();
      if (oldSecret === undefined) delete process.env.STRIPE_SECRET_KEY;
      else process.env.STRIPE_SECRET_KEY = oldSecret;
      if (oldWebhookSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
      else process.env.STRIPE_WEBHOOK_SECRET = oldWebhookSecret;
    }
  });

  it('does not mark payments paid when Stripe checkout is unavailable', async () => {
    const oldSecret = process.env.STRIPE_SECRET_KEY;
    const oldWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_WEBHOOK_SECRET;
    const findSpy = jest.spyOn(prisma.order, 'findUnique');
    const updateSpy = jest.spyOn(prisma.payment, 'update');
    try {
      const token = signAccess('customer-1', RoleName.CUSTOMER);
      const res = await request(app).post('/api/v1/payments/checkout-session')
        .set('Authorization', `Bearer ${token}`)
        .send({ orderId: 'order-1' });
      expect(res.status).toBe(503);
      expect(findSpy).not.toHaveBeenCalled();
      expect(updateSpy).not.toHaveBeenCalled();
    } finally {
      findSpy.mockRestore();
      updateSpy.mockRestore();
      if (oldSecret === undefined) delete process.env.STRIPE_SECRET_KEY;
      else process.env.STRIPE_SECRET_KEY = oldSecret;
      if (oldWebhookSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
      else process.env.STRIPE_WEBHOOK_SECRET = oldWebhookSecret;
    }
  });

  it('does not claim contact messages were sent when SMTP is unavailable', async () => {
    const keys = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'CONTACT_EMAIL'] as const;
    const previous = keys.map(key => process.env[key]);
    keys.forEach(key => delete process.env[key]);
    try {
      const res = await request(app).post('/api/v1/contact')
        .send({ name: 'Test Visitor', email: 'visitor@example.com', message: 'Please share your dinner menu.' });
      expect(res.status).toBe(503);
      expect(res.body.message).toMatch(/unavailable/i);
    } finally {
      keys.forEach((key, index) => {
        if (previous[index] === undefined) delete process.env[key];
        else process.env[key] = previous[index];
      });
    }
  });

  it('protects reservation creation', async () => {
    const res = await request(app).post('/api/v1/reservations').send({});
    expect(res.status).toBe(401);
  });

  it('protects analytics', async () => {
    const res = await request(app).get('/api/v1/analytics');
    expect(res.status).toBe(401);
  });

  it('rejects customers from admin order status updates', async () => {
    const token = signAccess('customer-1', RoleName.CUSTOMER);
    const res = await request(app).patch('/api/v1/orders/order-1/status').set('Authorization', `Bearer ${token}`).send({ status: 'PREPARING' });
    expect(res.status).toBe(403);
  });

  it('rejects customers from admin menu updates', async () => {
    const token = signAccess('customer-1', RoleName.CUSTOMER);
    const res = await request(app).post('/api/v1/menu').set('Authorization', `Bearer ${token}`).send({});
    expect(res.status).toBe(403);
  });

  it('rejects malformed access tokens', async () => {
    const res = await request(app).get('/api/v1/orders').set('Authorization', 'Bearer invalid');
    expect(res.status).toBe(401);
  });

  it('rejects an address that does not belong to the authenticated customer', async () => {
    const findAddressSpy = jest.spyOn(prisma.address, 'findFirst').mockResolvedValue(null);
    const token = signAccess('customer-1', RoleName.CUSTOMER);
    try {
      const res = await request(app).post('/api/v1/orders')
        .set('Authorization', `Bearer ${token}`)
        .send({ items: [{ itemId: 'menu-1', quantity: 1 }], addressId: 'other-address', paymentMethod: 'CASH' });
      expect(res.status).toBe(403);
      expect(findAddressSpy).toHaveBeenCalledWith(expect.objectContaining({
        where: { id: 'other-address', userId: 'customer-1' },
      }));
    } finally {
      findAddressSpy.mockRestore();
    }
  });

  it('rejects reservations scheduled in the past', async () => {
    const token = signAccess('customer-1', RoleName.CUSTOMER);
    const res = await request(app).post('/api/v1/reservations')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2020-01-01T19:30:00.000Z', time: '19:30', guests: 2 });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/future/i);
  });

  it('signs short-lived access tokens', () => {
    const token = signAccess('test-user', RoleName.ADMIN);
    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET || 'development-access-secret-change-me') as any;
    expect(payload.sub).toBe('test-user');
    expect(payload.role).toBe(RoleName.ADMIN);
  });

  it('returns menu data with pagination', async () => {
    const findSpy = jest.spyOn(prisma.menuItem, 'findMany').mockResolvedValue([] as never);
    const countSpy = jest.spyOn(prisma.menuItem, 'count').mockResolvedValue(0);
    const res = await request(app).get('/api/v1/menu?page=1&limit=12');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [], page: 1, limit: 12, total: 0, pages: 0 });
    findSpy.mockRestore(); countSpy.mockRestore();
  });

  it('restricts the complete menu inventory endpoint to admins', async () => {
    const findSpy = jest.spyOn(prisma.menuItem, 'findMany').mockResolvedValue([] as never);
    const countSpy = jest.spyOn(prisma.menuItem, 'count').mockResolvedValue(0);
    try {
      const staffToken = signAccess('staff-1', RoleName.STAFF);
      const denied = await request(app).get('/api/v1/admin/menu').set('Authorization', `Bearer ${staffToken}`);
      expect(denied.status).toBe(403);
      expect(findSpy).not.toHaveBeenCalled();

      const adminToken = signAccess('admin-1', RoleName.ADMIN);
      const allowed = await request(app).get('/api/v1/admin/menu?search=unavailable&limit=5')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(allowed.status).toBe(200);
      expect(allowed.body).toEqual({ items: [], page: 1, limit: 5, total: 0, pages: 0 });
      expect(findSpy).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({ OR: expect.any(Array) }),
        skip: 0,
        take: 5,
      }));
    } finally {
      findSpy.mockRestore();
      countSpy.mockRestore();
    }
  });

  it('allows admins to create validated menu items', async () => {
    const createdItem = {
      id: 'created-menu-item',
      name: 'Test Dish',
      slug: 'test-dish',
      description: 'A complete test dish description.',
      price: 18,
      imageUrl: 'https://example.com/dish.jpg',
      categoryId: 'category-1',
    };
    const createSpy = jest.spyOn(prisma.menuItem, 'create').mockResolvedValue(createdItem as never);
    try {
      const token = signAccess('admin-1', RoleName.ADMIN);
      const res = await request(app).post('/api/v1/menu')
        .set('Authorization', `Bearer ${token}`)
        .send({
          categoryId: 'category-1',
          name: 'Test Dish',
          slug: 'test-dish',
          description: 'A complete test dish description.',
          price: 18,
          imageUrl: 'https://example.com/dish.jpg',
        });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ name: 'Test Dish', slug: 'test-dish' });
      expect(createSpy).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ categoryId: 'category-1', name: 'Test Dish', price: 18 }),
      }));
    } finally {
      createSpy.mockRestore();
    }
  });

  it('filters menu search requests', async () => {
    const findSpy = jest.spyOn(prisma.menuItem, 'findMany').mockResolvedValue([] as never);
    const countSpy = jest.spyOn(prisma.menuItem, 'count').mockResolvedValue(0);
    const res = await request(app).get('/api/v1/menu?search=pizza&category=pizza&sort=price_asc');
    expect(res.status).toBe(200);
    expect(findSpy).toHaveBeenCalled();
    findSpy.mockRestore(); countSpy.mockRestore();
  });

  it('rejects invalid menu pagination and price ranges', async () => {
    const invalidLimit = await request(app).get('/api/v1/menu?limit=100');
    const invalidRange = await request(app).get('/api/v1/menu?minPrice=20&maxPrice=10');
    expect(invalidLimit.status).toBe(400);
    expect(invalidRange.status).toBe(400);
  });

  it('requires a refresh token for refresh requests', async () => {
    const res = await request(app).post('/api/v1/auth/refresh');
    expect(res.status).toBe(401);
  });

  it('uses cross-site production refresh cookies and rejects untrusted refresh origins', async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousClientUrl = process.env.CLIENT_URL;
    process.env.NODE_ENV = 'production';
    process.env.CLIENT_URL = 'https://savoria-website.vercel.app';
    const user = {
      id: 'admin-1',
      email: 'admin@example.com',
      name: 'Admin',
      passwordHash: 'password-hash',
      role: { name: RoleName.ADMIN },
    };
    const userSpy = jest.spyOn(prisma.user, 'findUnique').mockResolvedValue(user as never);
    const compareSpy = jest.spyOn(bcrypt, 'compare').mockImplementation(async () => true);
    const createSpy = jest.spyOn(prisma.refreshToken, 'create').mockResolvedValue({} as never);
    const findSpy = jest.spyOn(prisma.refreshToken, 'findFirst').mockResolvedValue({
      id: 'refresh-1',
      tokenHash: 'token-hash',
      userId: 'admin-1',
      revoked: false,
      expiresAt: new Date(Date.now() + 60_000),
    } as never);
    const updateSpy = jest.spyOn(prisma.refreshToken, 'update').mockResolvedValue({} as never);

    try {
      const login = await request(app).post('/api/v1/auth/login')
        .set('Origin', 'https://savoria-website.vercel.app')
        .send({ email: user.email, password: 'valid-password' });
      expect(login.status).toBe(200);
      expect(login.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
      expect(login.headers['set-cookie'][0]).toMatch(/Secure/i);
      expect(login.headers['set-cookie'][0]).toMatch(/SameSite=None/i);

      const refreshCookie = String(login.headers['set-cookie'][0]).split(';', 1)[0];
      expect(refreshCookie).toMatch(/^refreshToken=/);
      const denied = await request(app).post('/api/v1/auth/refresh')
        .set('Origin', 'https://untrusted.example')
        .set('Cookie', refreshCookie);
      expect(denied.status).toBe(403);
      expect(findSpy).not.toHaveBeenCalled();

      const refresh = await request(app).post('/api/v1/auth/refresh')
        .set('Origin', 'https://savoria-website.vercel.app')
        .set('Cookie', refreshCookie);
      expect(refresh.status).toBe(200);
      expect(refresh.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
      expect(refresh.headers['set-cookie'][0]).toMatch(/Secure/i);
      expect(refresh.headers['set-cookie'][0]).toMatch(/SameSite=None/i);
    } finally {
      userSpy.mockRestore();
      compareSpy.mockRestore();
      createSpy.mockRestore();
      findSpy.mockRestore();
      updateSpy.mockRestore();
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previousNodeEnv;
      if (previousClientUrl === undefined) delete process.env.CLIENT_URL;
      else process.env.CLIENT_URL = previousClientUrl;
    }
  });

  it('blocks customer access to staff reservation updates', async () => {
    const token = signAccess('customer-1', RoleName.CUSTOMER);
    const res = await request(app).patch('/api/v1/reservations/reservation-1/status').set('Authorization', `Bearer ${token}`).send({ status: 'CONFIRMED' });
    expect(res.status).toBe(403);
  });

  it('rejects default or short JWT secrets in production', () => {
    expect(() => getJwtSecrets({ NODE_ENV: 'production' })).toThrow('Production requires JWT_ACCESS_SECRET and JWT_REFRESH_SECRET');
    expect(() => getJwtSecrets({ NODE_ENV: 'production', JWT_ACCESS_SECRET: 'a'.repeat(32), JWT_REFRESH_SECRET: 'short' })).toThrow();
    expect(getJwtSecrets({ NODE_ENV: 'production', JWT_ACCESS_SECRET: 'a'.repeat(32), JWT_REFRESH_SECRET: 'b'.repeat(32) })).toEqual({
      access: 'a'.repeat(32),
      refresh: 'b'.repeat(32),
    });
  });

  it('validates menu updates instead of passing arbitrary request data to Prisma', async () => {
    const updateSpy = jest.spyOn(prisma.menuItem, 'update').mockResolvedValue({} as never);
    const token = signAccess('staff-1', RoleName.STAFF);
    const res = await request(app).patch('/api/v1/menu/menu-1').set('Authorization', `Bearer ${token}`).send({ price: -1 });
    expect(res.status).toBe(400);
    expect(updateSpy).not.toHaveBeenCalled();
    updateSpy.mockRestore();
  });

  it('filters and paginates staff order listings on the server', async () => {
    const findSpy = jest.spyOn(prisma.order, 'findMany').mockResolvedValue([] as never);
    const countSpy = jest.spyOn(prisma.order, 'count').mockResolvedValue(21);
    const token = signAccess('staff-1', RoleName.STAFF);
    const res = await request(app).get('/api/v1/orders?page=2&limit=10&status=PREPARING&search=SV-2&from=2026-12-01&to=2026-12-05')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [], page: 2, limit: 10, total: 21, pages: 3 });
    expect(findSpy).toHaveBeenCalledWith(expect.objectContaining({
      skip: 10,
      take: 10,
      where: expect.objectContaining({ status: 'PREPARING' }),
    }));
    findSpy.mockRestore();
    countSpy.mockRestore();
  });

  it('rejects invalid order filters', async () => {
    const token = signAccess('staff-1', RoleName.STAFF);
    const res = await request(app).get('/api/v1/orders?from=2026-12-06&to=2026-12-05').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('generates an idempotent daily report only with cron authorization', async () => {
    const oldSecret = process.env.CRON_SECRET;
    process.env.CRON_SECRET = 'test-cron-secret';
    const findSpy = jest.spyOn(prisma.order, 'findMany').mockResolvedValue([
      { total: 12.5, items: [{ name: 'Seasonal pasta', quantity: 2 }] },
    ] as never);
    const reportSpy = jest.spyOn(prisma.dailySalesReport, 'upsert').mockResolvedValue({
      id: 'report-1',
      reportDate: new Date('2026-12-04T00:00:00.000Z'),
      totalOrders: 1,
      totalRevenue: 12.5,
      popularDishes: [{ name: 'Seasonal pasta', quantity: 2 }],
      generatedAt: new Date('2026-12-05T00:00:00.000Z'),
    } as never);
    try {
      const unauthorized = await request(app).get('/api/cron/daily-sales');
      expect(unauthorized.status).toBe(401);
      const res = await request(app).get('/api/cron/daily-sales').set('Authorization', 'Bearer test-cron-secret');
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ totalOrders: 1, totalRevenue: 12.5, popularDishes: [{ name: 'Seasonal pasta', quantity: 2 }] });
      expect(reportSpy).toHaveBeenCalledWith(expect.objectContaining({
        create: expect.objectContaining({ totalOrders: 1, totalRevenue: 12.5 }),
      }));
    } finally {
      if (oldSecret === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = oldSecret;
      findSpy.mockRestore();
      reportSpy.mockRestore();
    }
  });
});
