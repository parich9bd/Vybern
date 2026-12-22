import { PrismaClient } from '@prisma/client';
import { iranianProvinces } from '../modules/shipping/shipping.schemas.js';

if (process.env.NODE_ENV === 'production') throw new Error('Development shipping seed is not available in production');
const prisma = new PrismaClient();
const prices = new Map([['Isfahan', 500_000], ['Tehran', 800_000]]);
try {
  const existing = new Set((await prisma.shippingRate.findMany({ select: { province: true } })).map((rate) => rate.province));
  const create = iranianProvinces.filter((province) => !existing.has(province)).map((province) => ({ province, method: 'Standard', priceMinor: prices.get(province) ?? 1_000_000, estimatedDays: 3, isActive: true }));
  if (create.length) await prisma.shippingRate.createMany({ data: create });
  console.log(`Created ${create.length} missing development shipping rates; existing rates were not changed.`);
} finally { await prisma.$disconnect(); }
