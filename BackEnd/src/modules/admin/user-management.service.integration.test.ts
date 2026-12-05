import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient, UserRole, UserStatus } from '@prisma/client';
import { AdminUserManagementService } from './user-management.service.js';

const prisma = new PrismaClient();
const suffix = String(Date.now()).slice(-8);
let firstSuperAdminId: string;
let secondSuperAdminId: string;
let adminId: string;
let preservedSuperAdmins: Array<{ id: string; status: UserStatus }> = [];

describe('Administrative user management integration', () => {
  beforeAll(async () => {
    preservedSuperAdmins = await prisma.user.findMany({ where: { role: UserRole.SUPER_ADMIN }, select: { id: true, status: true } });
    // This suite exercises the global invariant. Isolate it from the persistent
    // Playwright administrator fixture without deleting or mutating its role.
    await prisma.user.updateMany({ where: { id: { in: preservedSuperAdmins.filter((user) => user.status === UserStatus.ACTIVE).map((user) => user.id) } }, data: { status: UserStatus.SUSPENDED } });
    firstSuperAdminId = (await prisma.user.create({ data: { phone: `+98911${suffix}`, role: UserRole.SUPER_ADMIN } })).id;
    secondSuperAdminId = (await prisma.user.create({ data: { phone: `+98912${suffix}`, role: UserRole.SUPER_ADMIN } })).id;
    adminId = (await prisma.user.create({ data: { phone: `+98913${suffix}`, role: UserRole.ADMIN } })).id;
    await prisma.session.create({ data: { userId: adminId, tokenHash: `token-${suffix}`, csrfTokenHash: `csrf-${suffix}`, expiresAt: new Date(Date.now() + 60_000) } });
  });

  afterAll(async () => {
    const ids = [firstSuperAdminId, secondSuperAdminId, adminId];
    await prisma.session.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await Promise.all(preservedSuperAdmins.map((user) => prisma.user.update({ where: { id: user.id }, data: { status: user.status } })));
    await prisma.$disconnect();
  });

  it('lists administrative users without customer accounts', async () => {
    const result = await new AdminUserManagementService(prisma).list(1, 100);
    expect(result.data.map((user) => user.id)).toEqual(expect.arrayContaining([firstSuperAdminId, secondSuperAdminId, adminId]));
    expect(result.data.some((user) => user.role === UserRole.CUSTOMER)).toBe(false);
  });

  it('revokes active sessions after an administrative role change', async () => {
    const updated = await new AdminUserManagementService(prisma).update(adminId, { role: UserRole.SUPPORT });
    expect(updated.role).toBe(UserRole.SUPPORT);
    expect(await prisma.session.findFirst({ where: { userId: adminId, revokedAt: null } })).toBeNull();
  });

  it('prevents demoting or suspending the final active super administrator', async () => {
    const service = new AdminUserManagementService(prisma);
    await service.update(secondSuperAdminId, { status: UserStatus.SUSPENDED });
    await expect(service.update(firstSuperAdminId, { role: UserRole.ADMIN })).rejects.toMatchObject({ code: 'LAST_SUPER_ADMIN' });
    await expect(service.update(firstSuperAdminId, { status: UserStatus.SUSPENDED })).rejects.toMatchObject({ code: 'LAST_SUPER_ADMIN' });
  });

  it('serialises concurrent role and status transitions so one active super administrator remains', async () => {
    await prisma.user.update({ where: { id: firstSuperAdminId }, data: { status: UserStatus.SUSPENDED } });
    const first = (await prisma.user.create({ data: { phone: `+98914${suffix}`, role: UserRole.SUPER_ADMIN } })).id;
    const second = (await prisma.user.create({ data: { phone: `+98915${suffix}`, role: UserRole.SUPER_ADMIN } })).id;
    try {
      const service = new AdminUserManagementService(prisma);
      const results = await Promise.allSettled([
        service.update(first, { role: UserRole.ADMIN }),
        service.update(second, { status: UserStatus.SUSPENDED }),
      ]);
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
      expect(results.filter((result) => result.status === 'rejected').map((result) => result.status === 'rejected' ? result.reason.code : null)).toEqual(['LAST_SUPER_ADMIN']);
      expect(await prisma.user.count({ where: { role: UserRole.SUPER_ADMIN, status: UserStatus.ACTIVE } })).toBe(1);
    } finally {
      await prisma.user.deleteMany({ where: { id: { in: [first, second] } } });
    }
  });
});
