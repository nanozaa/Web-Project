import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, RoleName, OrderStatus, PaymentMethod, PaymentStatus, ReservationStatus } from '@prisma/client';
import { categoryData, dishData } from './seed-data';

const prisma = new PrismaClient();

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL must be configured before seeding');
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The destructive seed is disabled in production; use seed:menu or seed:demo-users');
  }
  const databaseHost = new URL(databaseUrl).hostname;
  if (!['localhost', '127.0.0.1', '::1'].includes(databaseHost) && process.env.ALLOW_DESTRUCTIVE_SEED !== 'true') {
    throw new Error('Refusing to delete records from a remote database without ALLOW_DESTRUCTIVE_SEED=true');
  }

  await prisma.notification.deleteMany();
  await prisma.review.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.address.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.menuCategory.deleteMany();
  await prisma.user.deleteMany();
  await prisma.role.deleteMany();

  const [customer, staff, admin] = await Promise.all([
    prisma.role.create({ data: { name: RoleName.CUSTOMER } }),
    prisma.role.create({ data: { name: RoleName.STAFF } }),
    prisma.role.create({ data: { name: RoleName.ADMIN } }),
  ]);
  const password = await bcrypt.hash('Password123!', 12);
  const customerUser = await prisma.user.create({ data: { name: 'Maya Bennett', email: 'customer@savoria.com', passwordHash: password, roleId: customer.id, phone: '+1 555 0142' } });
  await prisma.user.create({ data: { name: 'Theo Martin', email: 'staff@savoria.com', passwordHash: password, roleId: staff.id, phone: '+1 555 0143' } });
  await prisma.user.create({ data: { name: 'Aisha Laurent', email: 'admin@savoria.com', passwordHash: password, roleId: admin.id, phone: '+1 555 0144' } });

  for (const category of categoryData) await prisma.menuCategory.create({ data: { ...category } });

  const items = [] as Awaited<ReturnType<typeof prisma.menuItem.create>>[];
  for (const dish of dishData) {
    const category = await prisma.menuCategory.findUnique({ where: { slug: dish.categorySlug } });
    if (category) items.push(await prisma.menuItem.create({ data: {
      name: dish.name,
      slug: dish.slug,
      description: dish.description,
      price: dish.price,
      imageUrl: dish.imageUrl,
      featured: dish.featured,
      available: true,
      ingredients: ['Seasonal produce', 'House herbs'],
      allergens: ['Milk'],
      categoryId: category.id,
    } }));
  }

  await prisma.address.create({ data: { userId: customerUser.id, label: 'Home', line1: '18 Olive Street', city: 'Brooklyn', postcode: '11201', country: 'United States', isDefault: true } });

  for (let i = 0; i < 8; i++) {
    const item = items[i % items.length];
    const status = [OrderStatus.DELIVERED, OrderStatus.DELIVERED, OrderStatus.PREPARING, OrderStatus.CONFIRMED][i % 4];
    const quantity = (i % 3) + 1;
    await prisma.order.create({
      data: {
        orderNumber: `SV-${20260000 + i}`, userId: customerUser.id, status, subtotal: Number(item.price) * quantity, deliveryFee: 4.5, total: Number(item.price) * quantity + 4.5,
        items: { create: { itemId: item.id, name: item.name, unitPrice: item.price, quantity } },
        payment: { create: { method: i % 2 ? PaymentMethod.CARD : PaymentMethod.CASH, status: status === OrderStatus.DELIVERED ? PaymentStatus.PAID : PaymentStatus.PENDING, amount: Number(item.price) * quantity + 4.5 } },
      },
    });
  }
  await prisma.reservation.create({ data: { userId: customerUser.id, date: new Date(Date.now() + 86400000), time: '19:30', guests: 4, status: ReservationStatus.CONFIRMED } });
  await prisma.review.create({ data: { userId: customerUser.id, itemId: items[2].id, rating: 5, comment: 'Beautifully cooked and thoughtfully presented. We will be back.' } });
  console.log('Seed complete');
}

main().finally(() => prisma.$disconnect());
