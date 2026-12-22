import { Prisma, PrismaClient, ProductStatus } from '@prisma/client';

const prisma = new PrismaClient();

type LocaleCopy = { en: string; fa: string; de: string };
type CatalogueItem = { slug: string; sku: string; category: 'optical' | 'accessories'; image: string; name: LocaleCopy; colour: LocaleCopy; priceMinor: number; stockOnHand: number; featured?: boolean };

const catalogue: CatalogueItem[] = [
  { slug: 'aurelio', sku: 'VYB-AUR-CHAMPAGNE', category: 'optical', image: '/images/demo-products/aurelio.webp', name: { en: 'Aurelio', fa: 'اوریلیو', de: 'Aurelio' }, colour: { en: 'Champagne Gold', fa: 'طلایی شامپاینی', de: 'Champagnergold' }, priceMinor: 28_500_000, stockOnHand: 12, featured: true },
  { slug: 'valentino', sku: 'VYB-VAL-NOIR', category: 'optical', image: '/images/demo-products/valentino.webp', name: { en: 'Valentino', fa: 'والنتینو', de: 'Valentino' }, colour: { en: 'Midnight Black', fa: 'مشکی نیمه‌شب', de: 'Mitternachtsschwarz' }, priceMinor: 36_000_000, stockOnHand: 10, featured: true },
  { slug: 'lorenzo', sku: 'VYB-LOR-TORTOISE', category: 'optical', image: '/images/demo-products/lorenzo.webp', name: { en: 'Lorenzo', fa: 'لورنزو', de: 'Lorenzo' }, colour: { en: 'Tortoiseshell', fa: 'لاک‌پشتی', de: 'Schildpatt' }, priceMinor: 31_500_000, stockOnHand: 8, featured: true },
  { slug: 'serena', sku: 'VYB-SER-ROSE', category: 'optical', image: '/images/demo-products/serena.webp', name: { en: 'Serena', fa: 'سرنا', de: 'Serena' }, colour: { en: 'Rose Gold', fa: 'رزگلد', de: 'Roségold' }, priceMinor: 29_800_000, stockOnHand: 9, featured: true },
  { slug: 'marcello', sku: 'VYB-MAR-SILVER', category: 'optical', image: '/images/demo-products/marcello.webp', name: { en: 'Marcello', fa: 'مارچلو', de: 'Marcello' }, colour: { en: 'Silver Titanium', fa: 'تیتانیوم نقره‌ای', de: 'Silbertitan' }, priceMinor: 34_500_000, stockOnHand: 7, featured: true },
  { slug: 'vittoria', sku: 'VYB-VIT-ESPRESSO', category: 'optical', image: '/images/demo-products/vittoria.webp', name: { en: 'Vittoria', fa: 'ویتوریا', de: 'Vittoria' }, colour: { en: 'Espresso Brown', fa: 'قهوه‌ای اسپرسویی', de: 'Espressobraun' }, priceMinor: 32_000_000, stockOnHand: 11, featured: true },
  { slug: 'milano-case', sku: 'VYB-ACC-MILANO', category: 'accessories', image: '/images/accessories/milano-case.webp', name: { en: 'VYBERN Milano', fa: 'وایبرن میلانو', de: 'VYBERN Milano' }, colour: { en: 'Espresso', fa: 'اسپرسویی', de: 'Espresso' }, priceMinor: 2_400_000, stockOnHand: 20 },
  { slug: 'aurea-chain', sku: 'VYB-ACC-AUREA', category: 'accessories', image: '/images/accessories/aurea-chain.webp', name: { en: 'VYBERN Aurea', fa: 'وایبرن اورئا', de: 'VYBERN Aurea' }, colour: { en: 'Champagne', fa: 'شامپاینی', de: 'Champagner' }, priceMinor: 1_800_000, stockOnHand: 20 },
  { slug: 'seta-cloth', sku: 'VYB-ACC-SETA', category: 'accessories', image: '/images/accessories/seta-cloth.webp', name: { en: 'VYBERN Seta', fa: 'وایبرن ستا', de: 'VYBERN Seta' }, colour: { en: 'Ivory', fa: 'عاجی', de: 'Elfenbein' }, priceMinor: 650_000, stockOnHand: 30 },
];

const categories = {
  optical: { position: 1, names: { en: 'Optical eyewear', fa: 'عینک طبی', de: 'Optische Brillen' } },
  accessories: { position: 2, names: { en: 'Accessories', fa: 'لوازم جانبی', de: 'Accessoires' } },
} as const;

const tryOnAssets: Record<string, { modelUrl: string; dimensions: [number, number, number, number] }> = {
  aurelio: { modelUrl: '/virtual-try-on/products/demo-aurelio/aurelio.experimental.glb', dimensions: [134, 43, 18, 145] },
  valentino: { modelUrl: '/virtual-try-on/products/demo-valentino/valentino.refined.glb', dimensions: [154, 53, 19, 149] },
  lorenzo: { modelUrl: '/virtual-try-on/products/demo-lorenzo/lorenzo.experimental.glb', dimensions: [150, 61, 19, 148] },
  serena: { modelUrl: '/virtual-try-on/products/demo-serena/serena.experimental.glb', dimensions: [150, 60, 18, 144] },
  marcello: { modelUrl: '/virtual-try-on/products/demo-marcello/marcello.experimental.glb', dimensions: [137, 43, 18, 145] },
  vittoria: { modelUrl: '/virtual-try-on/products/demo-vittoria/vittoria.experimental.glb', dimensions: [148, 67, 19, 144] },
};
const tryOnCalibration = { originM: [0, 0, 0], rotationDeg: [0, 0, 0], offsetMm: [0, 0, 0], tiltDeg: 8, scale: 1, anchorBlend: .3 };

async function ensureCategory(slug: keyof typeof categories) {
  const definition = categories[slug];
  const category = await prisma.category.upsert({ where: { slug }, update: { position: definition.position, isActive: true }, create: { slug, position: definition.position } });
  await Promise.all((Object.entries(definition.names) as Array<[keyof LocaleCopy, string]>).map(([locale, name]) => prisma.categoryTranslation.upsert({ where: { categoryId_locale: { categoryId: category.id, locale } }, update: { name }, create: { categoryId: category.id, locale, name } })));
  return category;
}

async function ensureProduct(item: CatalogueItem, categoryId: string) {
  const asset = tryOnAssets[item.slug];
  const tryOn = asset ? { tryOnAvailable: true, tryOnModelUrl: asset.modelUrl, tryOnModelFormat: 'GLB' as const, frameWidthMm: asset.dimensions[0], lensWidthMm: asset.dimensions[1], bridgeWidthMm: asset.dimensions[2], templeLengthMm: asset.dimensions[3], calibration: tryOnCalibration } : { tryOnAvailable: false, tryOnModelUrl: null, tryOnModelFormat: null, frameWidthMm: null, lensWidthMm: null, bridgeWidthMm: null, templeLengthMm: null, calibration: Prisma.JsonNull };
  const product = await prisma.product.upsert({ where: { slug: item.slug }, update: { sku: item.sku, categoryId, basePriceMinor: item.priceMinor, currency: 'IRR', status: ProductStatus.ACTIVE, isFeatured: item.featured ?? false, ...tryOn }, create: { slug: item.slug, sku: item.sku, categoryId, basePriceMinor: item.priceMinor, currency: 'IRR', status: ProductStatus.ACTIVE, isFeatured: item.featured ?? false, ...tryOn } });
  await Promise.all((Object.entries(item.name) as Array<[keyof LocaleCopy, string]>).map(([locale, name]) => prisma.productTranslation.upsert({ where: { productId_locale: { productId: product.id, locale } }, update: { name, description: null, material: null }, create: { productId: product.id, locale, name } })));
  const image = await prisma.productImage.findFirst({ where: { productId: product.id }, orderBy: { position: 'asc' } });
  if (image) await prisma.productImage.update({ where: { id: image.id }, data: { url: item.image, alt: item.name.en, position: 0 } });
  else await prisma.productImage.create({ data: { productId: product.id, url: item.image, alt: item.name.en, position: 0 } });
  await prisma.productVariant.upsert({ where: { sku: `${item.sku}-STD` }, update: { name: item.colour.en, colour: item.colour.en, priceMinor: item.priceMinor, stockOnHand: item.stockOnHand, isActive: true }, create: { productId: product.id, sku: `${item.sku}-STD`, name: item.colour.en, colour: item.colour.en, priceMinor: item.priceMinor, stockOnHand: item.stockOnHand, isActive: true } });
}

async function main(): Promise<void> {
  const categoryIds = Object.fromEntries(await Promise.all((Object.keys(categories) as Array<keyof typeof categories>).map(async (slug) => [slug, (await ensureCategory(slug)).id]))) as Record<keyof typeof categories, string>;
  for (const item of catalogue) await ensureProduct(item, categoryIds[item.category]);
  // Keep the original seed record but repair its deliberately invalid placeholder image.
  await prisma.product.updateMany({ where: { slug: 'aurelia-noir' }, data: { tryOnAvailable: false, tryOnModelUrl: null, tryOnModelFormat: null } });
  await prisma.product.updateMany({ where: { slug: 'aurelia-noir' }, data: { currency: 'IRR', basePriceMinor: 38_000_000 } });
  await prisma.productVariant.updateMany({ where: { product: { slug: 'aurelia-noir' } }, data: { priceMinor: 38_000_000 } });
  await prisma.productImage.updateMany({ where: { product: { slug: 'aurelia-noir' } }, data: { url: '/images/demo-products/aurelio.webp' } });
}

main().then(() => prisma.$disconnect()).catch(async (error: unknown) => { console.error(error); await prisma.$disconnect(); process.exit(1); });
