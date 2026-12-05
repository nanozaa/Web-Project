export const categoryData = [
  { name: 'Small Plates', slug: 'small-plates', description: 'Designed for sharing', imageUrl: 'https://images.unsplash.com/photo-1547592180-85f173990554?w=900' },
  { name: 'Main Courses', slug: 'main-courses', description: 'The heart of the Savoria table', imageUrl: 'https://images.unsplash.com/photo-1547592180-85f173990554?w=900' },
  { name: 'Wood-Fired Pizza', slug: 'pizza', description: 'Long-fermented dough, charred in our oven', imageUrl: 'https://images.unsplash.com/photo-1579751626657-72bc17010498?w=900' },
  { name: 'Desserts', slug: 'desserts', description: 'A graceful finish', imageUrl: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=900' },
] as const;

export const dishData = [
  { name: 'Burrata & Heirloom Tomato', slug: 'burrata-heirloom-tomato', description: 'Creamy burrata, ripe tomatoes, basil oil and sea salt.', price: 16, categorySlug: 'small-plates', imageUrl: 'https://images.unsplash.com/photo-1625944525533-473f1a3d54e7?w=900', featured: true },
  { name: 'Wild Mushroom Croquettes', slug: 'wild-mushroom-croquettes', description: 'Crisp arancini, porcini, thyme and parmesan cream.', price: 14, categorySlug: 'small-plates', imageUrl: 'https://images.unsplash.com/photo-1548946526-f69e0d0da6cc?w=900', featured: false },
  { name: 'Charred Lemon Chicken', slug: 'charred-lemon-chicken', description: 'Free-range chicken, confit garlic, jus and greens.', price: 28, categorySlug: 'main-courses', imageUrl: 'https://images.unsplash.com/photo-1532550907401-a500c9a57435?w=900', featured: true },
  { name: 'Braised Beef Short Rib', slug: 'braised-beef-short-rib', description: 'Slow-cooked rib, pomme puree and red wine jus.', price: 34, categorySlug: 'main-courses', imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=900', featured: true },
  { name: 'Truffle & Provolone Pizza', slug: 'truffle-provolone-pizza', description: 'Truffle cream, provolone, mushroom and thyme.', price: 22, categorySlug: 'pizza', imageUrl: 'https://images.unsplash.com/photo-1574071311031-0b7f5fd2cb7e?w=900', featured: true },
  { name: 'San Marzano Pizza', slug: 'san-marzano-pizza', description: 'Tomato, fresh mozzarella, basil and extra virgin olive oil.', price: 19, categorySlug: 'pizza', imageUrl: 'https://images.unsplash.com/photo-1579751626657-72bc17010498?w=900', featured: false },
  { name: 'Dark Chocolate Torte', slug: 'dark-chocolate-torte', description: 'Valrhona chocolate, espresso caramel and cream.', price: 12, categorySlug: 'desserts', imageUrl: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=900', featured: true },
] as const;
