import request from 'supertest';
import jwt from 'jsonwebtoken';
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
