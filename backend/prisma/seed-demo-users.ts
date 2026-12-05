import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, RoleName } from '@prisma/client';
import { z } from 'zod';

const prisma = new PrismaClient();

const credentialsSchema = z.object({
  DEMO_CUSTOMER_EMAIL: z.string().email(),
  DEMO_CUSTOMER_PASSWORD: z.string().min(20),
  DEMO_STAFF_EMAIL: z.string().email(),
  DEMO_STAFF_PASSWORD: z.string().min(20),
  DEMO_ADMIN_EMAIL: z.string().email(),
  DEMO_ADMIN_PASSWORD: z.string().min(20),
});

async function main() {
  const credentials = credentialsSchema.parse(process.env);
  const passwords = [
    credentials.DEMO_CUSTOMER_PASSWORD,
    credentials.DEMO_STAFF_PASSWORD,
    credentials.DEMO_ADMIN_PASSWORD,
  ];
  if (new Set(passwords).size !== passwords.length) {
    throw new Error('Each demo role must use a different password');
  }

  const accounts = [
    { roleName: RoleName.CUSTOMER, name: 'Savoria Demo Customer', email: credentials.DEMO_CUSTOMER_EMAIL, password: passwords[0] },
    { roleName: RoleName.STAFF, name: 'Savoria Demo Staff', email: credentials.DEMO_STAFF_EMAIL, password: passwords[1] },
    { roleName: RoleName.ADMIN, name: 'Savoria Demo Admin', email: credentials.DEMO_ADMIN_EMAIL, password: passwords[2] },
  ];
  const passwordHashes = await Promise.all(accounts.map(account => bcrypt.hash(account.password, 12)));

  await prisma.$transaction(async tx => {
    const roles = await Promise.all(Object.values(RoleName).map(name =>
      tx.role.upsert({ where: { name }, update: {}, create: { name } }),
    ));
    const roleIds = new Map(roles.map(role => [role.name, role.id]));

    for (const [index, account] of accounts.entries()) {
      const existing = await tx.user.findUnique({ where: { email: account.email } });
      const roleId = roleIds.get(account.roleName);
      if (!roleId) throw new Error(`Missing role: ${account.roleName}`);
      if (existing) {
        if (existing.roleId !== roleId) throw new Error(`Existing account has a different role: ${account.email}`);
        continue;
      }
      await tx.user.create({
        data: { name: account.name, email: account.email, passwordHash: passwordHashes[index], roleId },
      });
    }
  });

  console.log('Demo role accounts created or already present; passwords were not printed');
}

main()
  .catch(error => {
    console.error('Demo account seeding failed', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
