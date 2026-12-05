import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { categoryData, dishData } from './seed-data';

const prisma = new PrismaClient();

async function main() {
  await prisma.menuCategory.createMany({
    data: categoryData.map(category => ({ ...category })),
    skipDuplicates: true,
  });

  const categories = await prisma.menuCategory.findMany({
    where: { slug: { in: categoryData.map(category => category.slug) } },
    select: { id: true, slug: true },
  });
  const categoryIds = new Map(categories.map(category => [category.slug, category.id]));
  const items = dishData.map(dish => {
    const categoryId = categoryIds.get(dish.categorySlug);
    if (!categoryId) throw new Error(`Missing menu category: ${dish.categorySlug}`);
    return {
      name: dish.name,
      slug: dish.slug,
      description: dish.description,
      price: dish.price,
      categoryId,
      imageUrl: dish.imageUrl,
      featured: dish.featured,
      available: true,
      ingredients: ['Seasonal produce', 'House herbs'],
      allergens: ['Milk'],
    };
  });

  await prisma.menuItem.createMany({ data: items, skipDuplicates: true });

  const knownBrokenImages = [
    { slug: 'wild-mushroom-croquettes', imageUrl: 'https://images.unsplash.com/photo-1548946526-f69e0d0da6cc?w=900' },
    { slug: 'truffle-provolone-pizza', imageUrl: 'https://images.unsplash.com/photo-1574071311031-0b7f5fd2cb7e?w=900' },
  ];
  for (const broken of knownBrokenImages) {
    const dish = dishData.find(item => item.slug === broken.slug);
    if (!dish) throw new Error(`Missing menu dish for image repair: ${broken.slug}`);
    await prisma.menuItem.updateMany({
      where: { slug: broken.slug, imageUrl: broken.imageUrl },
      data: { imageUrl: dish.imageUrl },
    });
  }

  console.log('Menu catalog seeded; known broken seed images repaired without overwriting custom images');
}

main()
  .catch(error => {
    console.error('Menu seed failed', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
