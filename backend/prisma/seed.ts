import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, RoleName, OrderStatus, PaymentMethod, PaymentStatus, ReservationStatus } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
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

  const categoryData = [
    ['Small Plates', 'small-plates', 'Designed for sharing', 'https://images.unsplash.com/photo-1547592180-85f173990554?w=900'],
    ['Main Courses', 'main-courses', 'The heart of the Savoria table', 'https://images.unsplash.com/photo-1547592180-85f173990554?w=900'],
    ['Wood-Fired Pizza', 'pizza', 'Long-fermented dough, charred in our oven', 'https://images.unsplash.com/photo-1579751626657-72bc17010498?w=900'],
    ['Desserts', 'desserts', 'A graceful finish', 'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=900'],
  ] as const;
  const categories = [] as { id: string; name: string }[];
  for (const [name, slug, description, imageUrl] of categoryData) categories.push(await prisma.menuCategory.create({ data: { name, slug, description, imageUrl } }));

  const dishes = [
    ['Burrata & Heirloom Tomato', 'burrata-heirloom-tomato', 'Creamy burrata, ripe tomatoes, basil oil and sea salt.', 16, 'small-plates', 'https://images.unsplash.com/photo-1625944525533-473f1a3d54e7?w=900', true],
    ['Wild Mushroom Croquettes', 'wild-mushroom-croquettes', 'Crisp arancini, porcini, thyme and parmesan cream.', 14, 'small-plates', 'https://images.unsplash.com/photo-1548946526-f69e0d0da6cc?w=900', false],
    ['Charred Lemon Chicken', 'charred-lemon-chicken', 'Free-range chicken, confit garlic, jus and greens.', 28, 'main-courses', 'https://images.unsplash.com/photo-1532550907401-a500c9a57435?w=900', true],
    ['Braised Beef Short Rib', 'braised-beef-short-rib', 'Slow-cooked rib, pomme puree and red wine jus.', 34, 'main-courses', 'https://images.unsplash.com/photo-1544025162-d76694265947?w=900', true],
    ['Truffle & Provolone Pizza', 'truffle-provolone-pizza', 'Truffle cream, provolone, mushroom and thyme.', 22, 'pizza', 'https://images.unsplash.com/photo-1574071311031-0b7f5fd2cb7e?w=900', true],
    ['San Marzano Pizza', 'san-marzano-pizza', 'Tomato, fresh mozzarella, basil and extra virgin olive oil.', 19, 'pizza', 'https://images.unsplash.com/photo-1579751626657-72bc17010498?w=900', false],
    ['Dark Chocolate Torte', 'dark-chocolate-torte', 'Valrhona chocolate, espresso caramel and cream.', 12, 'desserts', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=900', true],
  ] as const;
  const items = [] as Awaited<ReturnType<typeof prisma.menuItem.create>>[];
  for (const [name, slug, description, price, categorySlug, imageUrl, featured] of dishes) {
    const category = await prisma.menuCategory.findUnique({ where: { slug: categorySlug } });
    if (category) items.push(await prisma.menuItem.create({ data: { name, slug, description, price, imageUrl, featured, available: true, ingredients: ['Seasonal produce', 'House herbs'], allergens: ['Milk'], categoryId: category.id } }));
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
