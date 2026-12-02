import { execFileSync } from 'node:child_process';
import { PrismaClient, UserRole } from '../../BackEnd/node_modules/@prisma/client/default.js';

const databaseUrl = process.env.E2E_DATABASE_URL;
if (!databaseUrl || new URL(databaseUrl).pathname.replace(/^\//, '') !== 'vybern_test') {
  throw new Error('E2E_DATABASE_URL must target the dedicated vybern_test database.');
}

export default async function globalSetup() {
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], { cwd: '../BackEnd', env: { ...process.env, DATABASE_URL: databaseUrl }, stdio: 'inherit' });
  execFileSync('npx', ['tsx', 'prisma/seed.ts'], { cwd: '../BackEnd', env: { ...process.env, DATABASE_URL: databaseUrl }, stdio: 'inherit' });
  const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  try {
    const current = await prisma.$queryRaw<Array<{ current_database: string }>>`SELECT current_database()`;
    if (current[0]?.current_database !== 'vybern_test') throw new Error('Refusing to seed a non-E2E database.');
    await prisma.user.upsert({
      where: { phone: '+989100000001' },
      update: { role: UserRole.SUPER_ADMIN },
      create: { phone: '+989100000001', role: UserRole.SUPER_ADMIN },
    });
    await prisma.user.upsert({
      where: { phone: '+989100000002' },
      update: { role: UserRole.CUSTOMER },
      create: { phone: '+989100000002', role: UserRole.CUSTOMER },
    });
  } finally {
    await prisma.$disconnect();
  }
}
