import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import crypto from 'crypto';
import { z } from 'zod';
import { PrismaClient, RoleName, OrderStatus, PaymentMethod, ReservationStatus } from '@prisma/client';
import swaggerUi from 'swagger-ui-express';
import type { Server as SocketServer } from 'socket.io';

export const prisma = new PrismaClient();
let socketServer: SocketServer | undefined;
export function setSocketServer(server: SocketServer) { socketServer = server; }

export type AuthRequest = Request & { user?: { id: string; role: RoleName } };

export function getJwtSecrets(env: NodeJS.ProcessEnv = process.env) {
  const access = env.JWT_ACCESS_SECRET;
  const refresh = env.JWT_REFRESH_SECRET;
  if (env.NODE_ENV === 'production' && (!access || access.length < 32 || !refresh || refresh.length < 32)) {
    throw new Error('Production requires JWT_ACCESS_SECRET and JWT_REFRESH_SECRET of at least 32 characters');
  }
  return {
    access: access || 'development-access-secret-change-me',
    refresh: refresh || 'development-refresh-secret-change-me',
  };
}

const { access: accessSecret, refresh: refreshSecret } = getJwtSecrets();

export function signAccess(userId: string, role: RoleName) {
  return jwt.sign({ sub: userId, role }, accessSecret, { expiresIn: '15m' });
}

export function signRefresh(userId: string) {
  return jwt.sign({ sub: userId, type: 'refresh' }, refreshSecret, { expiresIn: '7d' });
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ message: 'Authentication required' });
  try {
    const payload = jwt.verify(header.slice(7), accessSecret) as { sub: string; role: RoleName };
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired access token' });
  }
}

export function requireRole(...roles: RoleName[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    if (!roles.includes(req.user.role)) return res.status(403).json({ message: 'Insufficient permissions' });
    next();
  };
}

const openApi = {
  openapi: '3.1.0',
  info: { title: 'Savoria Restaurant API', version: '1.1.0', description: 'REST API for customer ordering and restaurant operations.' },
  servers: [{ url: '/' }],
  tags: [
    { name: 'Health' }, { name: 'Authentication' }, { name: 'Menu' }, { name: 'Orders' },
    { name: 'Payments' }, { name: 'Reservations' }, { name: 'Reviews' }, { name: 'Analytics' },
  ],
  paths: {
    '/api/health': { get: { tags: ['Health'], summary: 'Check API health', security: [], responses: { '200': { description: 'API is responding.' } } } },
    '/api/v1/auth/register': { post: { tags: ['Authentication'], summary: 'Register a customer account', security: [], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['name', 'email', 'password'], properties: { name: { type: 'string', minLength: 2 }, email: { type: 'string', format: 'email' }, password: { type: 'string', minLength: 8 } } } } } }, responses: { '201': { description: 'Customer account created.' }, '400': { description: 'Invalid input.' }, '409': { description: 'Email is already registered.' } } } },
    '/api/v1/auth/login': { post: { tags: ['Authentication'], summary: 'Sign in and issue tokens', security: [], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', format: 'email' }, password: { type: 'string' } } } } } }, responses: { '200': { description: 'Access token returned; refresh token is an HTTP-only cookie.' }, '401': { description: 'Invalid credentials.' } } } },
    '/api/v1/auth/refresh': { post: { tags: ['Authentication'], summary: 'Rotate refresh token', security: [], responses: { '200': { description: 'Access token returned and refresh cookie rotated.' }, '401': { description: 'Refresh cookie is missing, invalid, expired, or revoked.' } } } },
    '/api/v1/auth/logout': { post: { tags: ['Authentication'], summary: 'Revoke the current refresh token', responses: { '204': { description: 'Signed out.' }, '401': { description: 'Authentication required.' } } } },
    '/api/v1/categories': { get: { tags: ['Menu'], summary: 'List categories with item counts', security: [], responses: { '200': { description: 'Category list.' } } } },
    '/api/v1/menu': {
      get: { tags: ['Menu'], summary: 'Search, filter, sort, and paginate menu items', security: [], parameters: [{ name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50 } }, { name: 'search', in: 'query', schema: { type: 'string' } }, { name: 'category', in: 'query', schema: { type: 'string' } }, { name: 'minPrice', in: 'query', schema: { type: 'number', minimum: 0 } }, { name: 'maxPrice', in: 'query', schema: { type: 'number', minimum: 0 } }, { name: 'sort', in: 'query', schema: { type: 'string', enum: ['price_asc', 'price_desc'] } }], responses: { '200': { description: 'Paginated matching menu items.' } } },
      post: { tags: ['Menu'], summary: 'Create a menu item (ADMIN)', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Menu item created.' }, '400': { description: 'Invalid input.' }, '403': { description: 'Administrator role required.' } } },
    },
    '/api/v1/menu/{menuItemKey}': {
      parameters: [{ name: 'menuItemKey', in: 'path', required: true, description: 'Use the menu item slug for GET and its ID for PATCH/DELETE.', schema: { type: 'string' } }],
      get: { tags: ['Menu'], summary: 'Get an item by slug with reviews', security: [], responses: { '200': { description: 'Menu item detail.' }, '404': { description: 'Menu item not found.' } } },
      patch: { tags: ['Menu'], summary: 'Update a menu item (STAFF or ADMIN)', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', minProperties: 1, description: 'One or more validated menu item fields.' } } } }, responses: { '200': { description: 'Menu item updated.' }, '400': { description: 'Invalid input.' }, '403': { description: 'Insufficient permissions.' } } },
      delete: { tags: ['Menu'], summary: 'Delete a menu item (ADMIN)', security: [{ bearerAuth: [] }], responses: { '204': { description: 'Menu item deleted.' }, '403': { description: 'Insufficient permissions.' } } },
    },
    '/api/v1/orders': {
      get: { tags: ['Orders'], summary: 'List caller orders or all orders for staff/admin', security: [{ bearerAuth: [] }], parameters: [{ name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50 } }, { name: 'status', in: 'query', schema: { type: 'string', enum: Object.values(OrderStatus) } }, { name: 'search', in: 'query', schema: { type: 'string', maxLength: 100 } }, { name: 'from', in: 'query', description: 'Inclusive UTC date.', schema: { type: 'string', format: 'date' } }, { name: 'to', in: 'query', description: 'Inclusive UTC date.', schema: { type: 'string', format: 'date' } }], responses: { '200': { description: 'Paginated filtered orders.' }, '400': { description: 'Invalid filters.' }, '401': { description: 'Authentication required.' } } },
      post: { tags: ['Orders'], summary: 'Place an order', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['items', 'paymentMethod'], properties: { items: { type: 'array', minItems: 1, items: { type: 'object', required: ['itemId', 'quantity'], properties: { itemId: { type: 'string' }, quantity: { type: 'integer', minimum: 1 } } } }, addressId: { type: 'string' }, paymentMethod: { type: 'string', enum: ['CARD', 'CASH'] }, notes: { type: 'string' } } } } } }, responses: { '201': { description: 'Order created.' }, '400': { description: 'Invalid order or unavailable item.' }, '401': { description: 'Authentication required.' } } },
    },
    '/api/v1/orders/{id}/status': { patch: { tags: ['Orders'], summary: 'Change order status (STAFF or ADMIN)', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: Object.values(OrderStatus) } } } } } }, responses: { '200': { description: 'Order updated; local Socket.IO clients are notified.' }, '403': { description: 'Insufficient permissions.' } } } },
    '/api/v1/payments/intent': { post: { tags: ['Payments'], summary: 'Create a Stripe payment intent', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['orderId'], properties: { orderId: { type: 'string' } } } } } }, responses: { '200': { description: 'Stripe client secret or explicitly marked demo result.' }, '404': { description: 'Order not found.' } } } },
    '/api/v1/payments/webhook': { post: { tags: ['Payments'], summary: 'Accept a Stripe-signed webhook', security: [], parameters: [{ name: 'Stripe-Signature', in: 'header', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Event accepted.' }, '400': { description: 'Invalid signature.' }, '503': { description: 'Stripe is not configured.' } } } },
    '/api/v1/reservations': {
      get: { tags: ['Reservations'], summary: 'List caller reservations or all for staff/admin', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Reservations ordered by date.' } } },
      post: { tags: ['Reservations'], summary: 'Request a table reservation', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['date', 'time', 'guests'], properties: { date: { type: 'string', format: 'date-time' }, time: { type: 'string', pattern: String.raw`^\d{2}:\d{2}$` }, guests: { type: 'integer', minimum: 1, maximum: 20 }, specialNotes: { type: 'string' } } } } } }, responses: { '201': { description: 'Reservation requested.' }, '409': { description: 'Time slot is fully booked.' } } },
    },
    '/api/v1/reservations/{id}/status': { patch: { tags: ['Reservations'], summary: 'Update reservation status (STAFF or ADMIN)', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED'] } } } } } }, responses: { '200': { description: 'Reservation updated.' }, '403': { description: 'Insufficient permissions.' } } } },
    '/api/v1/reviews': { post: { tags: ['Reviews'], summary: 'Create or update a review', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['itemId', 'rating', 'comment'], properties: { itemId: { type: 'string' }, rating: { type: 'integer', minimum: 1, maximum: 5 }, comment: { type: 'string', minLength: 3, maxLength: 1000 } } } } } }, responses: { '201': { description: 'Review saved.' }, '400': { description: 'Invalid input.' } } } },
    '/api/v1/analytics': { get: { tags: ['Analytics'], summary: 'Get operational metrics (STAFF or ADMIN)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Revenue, orders, average order value, customers, and popular dishes.' }, '403': { description: 'Insufficient permissions.' } } } },
    '/api/v1/analytics/daily-reports': { get: { tags: ['Analytics'], summary: 'List daily sales reports (STAFF or ADMIN)', security: [{ bearerAuth: [] }], parameters: [{ name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50 } }], responses: { '200': { description: 'Paginated daily reports.' }, '403': { description: 'Insufficient permissions.' } } } },
    '/api/cron/daily-sales': { get: { tags: ['Analytics'], summary: 'Generate or refresh the previous UTC day report', description: 'Called by Vercel Cron. Requires Authorization: Bearer CRON_SECRET.', security: [], responses: { '200': { description: 'Report persisted.' }, '401': { description: 'Invalid cron authorization.' }, '503': { description: 'CRON_SECRET is not configured.' } } } },
  },
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
};

const menuItemSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().min(2).max(120),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().min(10).max(2000),
  price: z.number().positive().max(10000),
  imageUrl: z.string().url(),
  available: z.boolean().optional(),
  featured: z.boolean().optional(),
  ingredients: z.array(z.string().max(80)).max(30).optional(),
  allergens: z.array(z.string().max(80)).max(30).optional(),
});

const orderQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.nativeEnum(OrderStatus).optional(),
  search: z.string().trim().max(100).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
}).refine(query => !query.from || !query.to || query.from <= query.to, {
  message: 'The from date must be on or before the to date',
  path: ['from'],
});

const menuQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().min(1).optional(),
  minPrice: z.preprocess(value => value === '' ? undefined : value, z.coerce.number().min(0)).optional(),
  maxPrice: z.preprocess(value => value === '' ? undefined : value, z.coerce.number().min(0)).optional(),
  sort: z.enum(['price_asc', 'price_desc']).optional(),
}).refine(query => query.minPrice === undefined || query.maxPrice === undefined || query.minPrice <= query.maxPrice, {
  message: 'minPrice must be less than or equal to maxPrice',
  path: ['minPrice'],
});

export function createApp() {
  const app = express();
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
  app.post('/api/v1/payments/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
    if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) return res.status(503).json({ message: 'Stripe webhook not configured' });
    try {
      const Stripe = (await import('stripe')).default;
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
      const event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'] as string, process.env.STRIPE_WEBHOOK_SECRET);
      if (event.type === 'payment_intent.succeeded') {
        const intent = event.data.object as { id: string };
        await prisma.payment.updateMany({ where: { stripePaymentIntentId: intent.id }, data: { status: 'PAID', transactionRef: intent.id } });
      }
      if (event.type === 'payment_intent.payment_failed') {
        const intent = event.data.object as { id: string };
        await prisma.payment.updateMany({ where: { stripePaymentIntentId: intent.id }, data: { status: 'FAILED' } });
      }
      res.json({ received: true });
    } catch {
      res.status(400).json({ message: 'Invalid Stripe webhook signature' });
    }
  });
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-7' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'Savoria API', timestamp: new Date().toISOString() }));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApi));
  app.get('/api/cron/daily-sales', async (req, res, next) => {
    const secret = process.env.CRON_SECRET;
    const authorization = req.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!secret) return res.status(503).json({ message: 'Daily report scheduling is not configured' });
    const tokenBytes = Buffer.from(token);
    const secretBytes = Buffer.from(secret);
    if (tokenBytes.length !== secretBytes.length || !crypto.timingSafeEqual(tokenBytes, secretBytes)) {
      return res.status(401).json({ message: 'Invalid cron authorization' });
    }
    try {
      const now = new Date();
      const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
      const reportDate = new Date(end.getTime() - 86400000);
      const orders = await prisma.order.findMany({
        where: { createdAt: { gte: reportDate, lt: end }, status: { not: OrderStatus.CANCELLED } },
        include: { items: true },
      });
      const totalRevenue = orders.reduce((sum, order) => sum + Number(order.total), 0);
      const dishes = new Map<string, number>();
      for (const order of orders) {
        for (const item of order.items) dishes.set(item.name, (dishes.get(item.name) || 0) + item.quantity);
      }
      const popularDishes = [...dishes.entries()]
        .map(([name, quantity]) => ({ name, quantity }))
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 5);
      const report = await prisma.dailySalesReport.upsert({
        where: { reportDate },
        create: { reportDate, totalOrders: orders.length, totalRevenue, popularDishes },
        update: { totalOrders: orders.length, totalRevenue, popularDishes },
      });
      res.json({ reportDate: report.reportDate, totalOrders: report.totalOrders, totalRevenue: Number(report.totalRevenue), popularDishes: report.popularDishes });
    } catch (error) {
      next(error);
    }
  });

  const router = express.Router();

  router.post('/auth/register', async (req, res, next) => {
    try {
      const body = z.object({ name: z.string().min(2), email: z.string().email(), password: z.string().min(8) }).parse(req.body);
      const existing = await prisma.user.findUnique({ where: { email: body.email } });
      if (existing) return res.status(409).json({ message: 'Email already registered' });
      const customerRole = await prisma.role.findUnique({ where: { name: RoleName.CUSTOMER } });
      if (!customerRole) return res.status(503).json({ message: 'Database seed not applied' });
      const user = await prisma.user.create({ data: { name: body.name, email: body.email, passwordHash: await bcrypt.hash(body.password, 12), roleId: customerRole.id } });
      res.status(201).json({ id: user.id, name: user.name, email: user.email });
    } catch (error) { next(error); }
  });

  router.post('/auth/login', async (req, res, next) => {
    try {
      const body = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
      const user = await prisma.user.findUnique({ where: { email: body.email }, include: { role: true } });
      if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) return res.status(401).json({ message: 'Invalid email or password' });
      const accessToken = signAccess(user.id, user.role.name);
      const refreshToken = signRefresh(user.id);
      await prisma.refreshToken.create({ data: { tokenHash: crypto.createHash('sha256').update(refreshToken).digest('hex'), userId: user.id, expiresAt: new Date(Date.now() + 7 * 86400000) } });
      res.cookie('refreshToken', refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 7 * 86400000 });
      res.json({ accessToken, user: { id: user.id, name: user.name, email: user.email, role: user.role.name } });
    } catch (error) { next(error); }
  });

  router.post('/auth/logout', requireAuth, async (req: AuthRequest, res) => {
    const token = req.cookies?.refreshToken;
    if (token) await prisma.refreshToken.updateMany({ where: { tokenHash: crypto.createHash('sha256').update(token).digest('hex') }, data: { revoked: true } });
    res.clearCookie('refreshToken');
    res.status(204).send();
  });

  router.post('/auth/refresh', async (req, res, next) => {
    try {
      const token = req.cookies?.refreshToken;
      if (!token) return res.status(401).json({ message: 'Refresh token missing' });
      const payload = jwt.verify(token, refreshSecret) as { sub: string };
      const hash = crypto.createHash('sha256').update(token).digest('hex');
      const stored = await prisma.refreshToken.findFirst({ where: { tokenHash: hash, revoked: false, expiresAt: { gt: new Date() } } });
      if (!stored) return res.status(401).json({ message: 'Refresh token revoked or expired' });
      const user = await prisma.user.findUnique({ where: { id: payload.sub }, include: { role: true } });
      if (!user) return res.status(401).json({ message: 'User not found' });
      await prisma.refreshToken.update({ where: { id: stored.id }, data: { revoked: true } });
      const newRefresh = signRefresh(user.id);
      await prisma.refreshToken.create({ data: { tokenHash: crypto.createHash('sha256').update(newRefresh).digest('hex'), userId: user.id, expiresAt: new Date(Date.now() + 7 * 86400000) } });
      res.cookie('refreshToken', newRefresh, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 7 * 86400000 });
      res.json({ accessToken: signAccess(user.id, user.role.name) });
    } catch (error) { next(error); }
  });

  router.get('/categories', async (_req, res, next) => {
    try { res.json(await prisma.menuCategory.findMany({ include: { _count: { select: { items: true } } }, orderBy: { name: 'asc' } })); } catch (error) { next(error); }
  });

  router.get('/menu', async (req, res, next) => {
    try {
      const query = menuQuerySchema.parse(req.query);
      const { page, limit, search, category, minPrice, maxPrice } = query;
      const sort = query.sort === 'price_desc' ? { price: 'desc' as const } : query.sort === 'price_asc' ? { price: 'asc' as const } : { createdAt: 'desc' as const };
      const where = {
        available: true,
        ...(search ? { OR: [{ name: { contains: search, mode: 'insensitive' as const } }, { description: { contains: search, mode: 'insensitive' as const } }] } : {}),
        ...(category ? { category: { slug: category } } : {}),
        ...(minPrice !== undefined || maxPrice !== undefined ? { price: { ...(minPrice !== undefined ? { gte: minPrice } : {}), ...(maxPrice !== undefined ? { lte: maxPrice } : {}) } } : {}),
      };
      const [items, total] = await Promise.all([prisma.menuItem.findMany({ where, include: { category: true }, orderBy: sort, skip: (page - 1) * limit, take: limit }), prisma.menuItem.count({ where })]);
      res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
    } catch (error) { next(error); }
  });

  router.get('/menu/:slug', async (req, res, next) => {
    try {
      const item = await prisma.menuItem.findUnique({ where: { slug: req.params.slug }, include: { category: true, reviews: { include: { user: { select: { name: true } } }, orderBy: { createdAt: 'desc' } } } });
      if (!item) return res.status(404).json({ message: 'Menu item not found' });
      res.json(item);
    } catch (error) { next(error); }
  });

  router.post('/menu', requireAuth, requireRole(RoleName.ADMIN), async (req, res, next) => {
    try {
      const body = menuItemSchema.parse(req.body);
      res.status(201).json(await prisma.menuItem.create({ data: { ...body, price: body.price } }));
    } catch (error) { next(error); }
  });

  router.patch('/menu/:id', requireAuth, requireRole(RoleName.ADMIN, RoleName.STAFF), async (req, res, next) => {
    try {
      const body = menuItemSchema.partial().refine(value => Object.keys(value).length > 0, 'At least one menu field is required').parse(req.body);
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      res.json(await prisma.menuItem.update({ where: { id }, data: body }));
    } catch (error) { next(error); }
  });

  router.delete('/menu/:id', requireAuth, requireRole(RoleName.ADMIN), async (req, res, next) => {
    try { const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id; await prisma.menuItem.delete({ where: { id } }); res.status(204).send(); } catch (error) { next(error); }
  });

  router.post('/orders', requireAuth, async (req: AuthRequest, res, next) => {
    try {
      const body = z.object({ items: z.array(z.object({ itemId: z.string(), quantity: z.number().int().positive(), options: z.any().optional() })).min(1), addressId: z.string().optional(), paymentMethod: z.enum(['CARD', 'CASH']), notes: z.string().optional() }).parse(req.body);
      const dbItems = await prisma.menuItem.findMany({ where: { id: { in: body.items.map(i => i.itemId) }, available: true } });
      if (dbItems.length !== body.items.length) return res.status(400).json({ message: 'One or more items are unavailable' });
      const subtotal = dbItems.reduce((sum, item) => sum + Number(item.price) * body.items.find(i => i.itemId === item.id)!.quantity, 0);
      const deliveryFee = body.paymentMethod === 'CASH' ? 4.5 : 4.5;
      const order = await prisma.order.create({
        data: {
          orderNumber: `SV-${Date.now().toString().slice(-8)}`,
          userId: req.user!.id, addressId: body.addressId, subtotal, deliveryFee, total: subtotal + deliveryFee, notes: body.notes,
          items: { create: dbItems.map(item => ({ itemId: item.id, name: item.name, unitPrice: item.price, quantity: body.items.find(i => i.itemId === item.id)!.quantity, options: body.items.find(i => i.itemId === item.id)!.options })) },
          payment: { create: { method: body.paymentMethod as PaymentMethod, amount: subtotal + deliveryFee, status: body.paymentMethod === 'CASH' ? 'PENDING' : 'PENDING' } },
        }, include: { items: true, payment: true }
      });
      res.status(201).json(order);
    } catch (error) { next(error); }
  });

  router.post('/payments/intent', requireAuth, async (req: AuthRequest, res, next) => {
    try {
      const body = z.object({ orderId: z.string() }).parse(req.body);
      const order = await prisma.order.findUnique({ where: { id: body.orderId }, include: { payment: true } });
      if (!order || (order.userId !== req.user!.id && req.user!.role === RoleName.CUSTOMER)) return res.status(404).json({ message: 'Order not found' });
      if (!process.env.STRIPE_SECRET_KEY) {
        await prisma.payment.update({ where: { orderId: order.id }, data: { status: 'PAID', transactionRef: `demo-${order.orderNumber}` } });
        return res.json({ demo: true, clientSecret: null, status: 'PAID' });
      }
      const Stripe = (await import('stripe')).default;
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
      const intent = await stripe.paymentIntents.create({ amount: Math.round(Number(order.total) * 100), currency: 'usd', metadata: { orderId: order.id } });
      await prisma.payment.update({ where: { orderId: order.id }, data: { stripePaymentIntentId: intent.id, status: 'PENDING' } });
      res.json({ clientSecret: intent.client_secret });
    } catch (error) { next(error); }
  });

  router.get('/orders', requireAuth, async (req: AuthRequest, res, next) => {
    try {
      const query = orderQuerySchema.parse(req.query);
      const canManage = req.user!.role === RoleName.ADMIN || req.user!.role === RoleName.STAFF;
      const where = {
        ...(canManage ? {} : { userId: req.user!.id }),
        ...(query.status ? { status: query.status } : {}),
        ...(query.search ? {
          OR: [
            { orderNumber: { contains: query.search, mode: 'insensitive' as const } },
            { user: { name: { contains: query.search, mode: 'insensitive' as const } } },
            { user: { email: { contains: query.search, mode: 'insensitive' as const } } },
          ],
        } : {}),
        ...(query.from || query.to ? {
          createdAt: {
            ...(query.from ? { gte: new Date(`${query.from}T00:00:00.000Z`) } : {}),
            ...(query.to ? { lt: new Date(Date.parse(`${query.to}T00:00:00.000Z`) + 86400000) } : {}),
          },
        } : {}),
      };
      const [items, total] = await Promise.all([
        prisma.order.findMany({ where, include: { items: true, payment: true, user: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: 'desc' }, skip: (query.page - 1) * query.limit, take: query.limit }),
        prisma.order.count({ where }),
      ]);
      res.json({ items, page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) });
    } catch (error) { next(error); }
  });

  router.patch('/orders/:id/status', requireAuth, requireRole(RoleName.ADMIN, RoleName.STAFF), async (req, res, next) => {
    try {
      const body = z.object({ status: z.nativeEnum(OrderStatus) }).parse(req.body);
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const order = await prisma.order.update({ where: { id }, data: { status: body.status }, include: { items: true, payment: true } });
      socketServer?.to(`order:${order.id}`).emit('order-status', { orderId: order.id, status: order.status, updatedAt: order.updatedAt });
      res.json(order);
    } catch (error) { next(error); }
  });

  router.post('/reservations', requireAuth, async (req: AuthRequest, res, next) => {
    try {
      const body = z.object({ date: z.string().datetime(), time: z.string().regex(/^\d{2}:\d{2}$/), guests: z.number().int().min(1).max(20), specialNotes: z.string().optional() }).parse(req.body);
      const existing = await prisma.reservation.count({ where: { date: new Date(body.date), time: body.time, status: { in: [ReservationStatus.PENDING, ReservationStatus.CONFIRMED] } } });
      if (existing >= 8) return res.status(409).json({ message: 'This reservation slot is fully booked' });
      res.status(201).json(await prisma.reservation.create({ data: { userId: req.user!.id, date: new Date(body.date), time: body.time, guests: body.guests, specialNotes: body.specialNotes } }));
    } catch (error) { next(error); }
  });

  router.get('/reservations', requireAuth, async (req: AuthRequest, res, next) => {
    try {
      const manage = req.user!.role === RoleName.ADMIN || req.user!.role === RoleName.STAFF;
      res.json(await prisma.reservation.findMany({ where: manage ? {} : { userId: req.user!.id }, include: { user: { select: { name: true, email: true } } }, orderBy: { date: 'asc' } }));
    } catch (error) { next(error); }
  });

  router.patch('/reservations/:id/status', requireAuth, requireRole(RoleName.ADMIN, RoleName.STAFF), async (req, res, next) => {
    try {
      const body = z.object({ status: z.nativeEnum(ReservationStatus) }).parse(req.body);
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      res.json(await prisma.reservation.update({ where: { id }, data: { status: body.status } }));
    } catch (error) { next(error); }
  });

  router.post('/reviews', requireAuth, async (req: AuthRequest, res, next) => {
    try {
      const body = z.object({ itemId: z.string(), rating: z.number().int().min(1).max(5), comment: z.string().min(3).max(1000) }).parse(req.body);
      res.status(201).json(await prisma.review.upsert({ where: { userId_itemId: { userId: req.user!.id, itemId: body.itemId } }, update: { rating: body.rating, comment: body.comment }, create: { userId: req.user!.id, ...body } }));
    } catch (error) { next(error); }
  });

  router.get('/analytics', requireAuth, requireRole(RoleName.ADMIN, RoleName.STAFF), async (_req, res, next) => {
    try {
      const [orders, users, items] = await Promise.all([
        prisma.order.findMany({ where: { status: { not: 'CANCELLED' } }, include: { items: true } }),
        prisma.user.count({ where: { role: { name: RoleName.CUSTOMER } } }),
        prisma.menuItem.count(),
      ]);
      const revenue = orders.reduce((sum, o) => sum + Number(o.total), 0);
      const dishCounts = new Map<string, { name: string; quantity: number }>();
      for (const order of orders) for (const line of order.items) dishCounts.set(line.name, { name: line.name, quantity: (dishCounts.get(line.name)?.quantity || 0) + line.quantity });
      res.json({ totalRevenue: revenue, totalOrders: orders.length, averageOrderValue: orders.length ? revenue / orders.length : 0, customers: users, menuItems: items, popularDishes: [...dishCounts.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5) });
    } catch (error) { next(error); }
  });

  router.get('/analytics/daily-reports', requireAuth, requireRole(RoleName.ADMIN, RoleName.STAFF), async (req, res, next) => {
    try {
      const page = z.coerce.number().int().min(1).default(1).parse(req.query.page);
      const limit = z.coerce.number().int().min(1).max(50).default(10).parse(req.query.limit);
      const [items, total] = await Promise.all([
        prisma.dailySalesReport.findMany({ orderBy: { reportDate: 'desc' }, skip: (page - 1) * limit, take: limit }),
        prisma.dailySalesReport.count(),
      ]);
      res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
    } catch (error) { next(error); }
  });

  app.use('/api/v1', router);
  app.use((req, res) => res.status(404).json({ message: `Route ${req.method} ${req.path} not found` }));
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof z.ZodError) return res.status(400).json({ message: 'Validation failed', errors: error.issues });
    console.error(error);
    res.status(500).json({ message: 'Internal server error' });
  });
  return app;
}

export default createApp();
