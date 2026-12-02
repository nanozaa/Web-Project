import request from 'supertest';
import jwt from 'jsonwebtoken';
import { RoleName } from '@prisma/client';
import { createApp, prisma, requireRole, signAccess } from './app';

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

  it('requires a refresh token for refresh requests', async () => {
    const res = await request(app).post('/api/v1/auth/refresh');
    expect(res.status).toBe(401);
  });

  it('blocks customer access to staff reservation updates', async () => {
    const token = signAccess('customer-1', RoleName.CUSTOMER);
    const res = await request(app).patch('/api/v1/reservations/reservation-1/status').set('Authorization', `Bearer ${token}`).send({ status: 'CONFIRMED' });
    expect(res.status).toBe(403);
  });
});
