import { execFileSync } from 'node:child_process';
import { PrismaClient, UserRole } from '../../BackEnd/node_modules/@prisma/client/default.js';

const databaseUrl = process.env.E2E_DATABASE_URL;
if (!databaseUrl || new URL(databaseUrl).pathname.replace(/^\//, '') !== 'vybern_test') {
  throw new Error('E2E_DATABASE_URL must target the dedicated vybern_test database.');
}

export default async function globalSetup() {
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], { cwd: '../BackEnd', env: { ...process.env, DATABASE_URL: databaseUrl }, stdio: 'inherit' });
  execFileSync('npx', ['tsx', 'prisma/seed.ts'], { cwd: '../BackEnd', env: { ...process.env, DATABASE_URL: databaseUrl }, stdio: 'inherit' });
  // Checkout E2E uses the approved development tariffs. The script only creates
  // missing province rates and deliberately preserves anything already configured.
  execFileSync('npx', ['tsx', 'src/scripts/seed-development-shipping.ts'], { cwd: '../BackEnd', env: { ...process.env, DATABASE_URL: databaseUrl }, stdio: 'inherit' });
  const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  try {
    const current = await prisma.$queryRaw<Array<{ current_database: string }>>`SELECT current_database()`;
    if (current[0]?.current_database !== 'vybern_test') throw new Error('Refusing to seed a non-E2E database.');
    // Remove only E2E-owned fixtures so interrupted runs cannot make the next
    // isolated lifecycle run collide. Cascading relations are limited to those
    // fixtures, and this setup is guarded to the dedicated test database.
    await Promise.all([
      prisma.cmsSection.deleteMany({ where: { key: 'boutique' } }),
      prisma.collection.deleteMany({ where: { slug: { startsWith: 'e2e-collection-' } } }),
    ]);
    await Promise.all(['+989100000001', '+989100000003', '+989100000004', '+989100000005', '+989100000006', '+989100000007', '+989100000008', '+989100000009'].map((phone) => prisma.user.upsert({
      where: { phone }, update: { role: UserRole.SUPER_ADMIN, status: 'ACTIVE' }, create: { phone, role: UserRole.SUPER_ADMIN },
    })));
    await prisma.user.upsert({
      where: { phone: '+989100000002' },
      update: { role: UserRole.CUSTOMER },
      create: { phone: '+989100000002', role: UserRole.CUSTOMER },
    });
  } finally {
    await prisma.$disconnect();
  }
}
