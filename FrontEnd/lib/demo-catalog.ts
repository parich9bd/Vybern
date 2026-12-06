import { demoFeaturedProducts, type DemoColourKey } from './demo-featured-products';
import { demoAccessories, type DemoAccessoryColour } from './demo-accessories';
import type { CatalogProduct, CatalogResult } from './catalog-client';

const colourLabels: Record<DemoColourKey, Record<'en' | 'fa' | 'de', string>> = {
  champagneGold: { en: 'Champagne Gold', fa: 'طلایی شامپاینی', de: 'Champagnergold' },
  midnightBlack: { en: 'Midnight Black', fa: 'مشکی نیمه‌شب', de: 'Mitternachtsschwarz' },
  tortoiseshell: { en: 'Tortoiseshell', fa: 'لاک‌پشتی', de: 'Schildpatt' },
  roseGold: { en: 'Rose Gold', fa: 'رزگلد', de: 'Roségold' },
  silverTitanium: { en: 'Silver Titanium', fa: 'تیتانیوم نقره‌ای', de: 'Silbertitan' },
  espressoBrown: { en: 'Espresso Brown', fa: 'قهوه‌ای اسپرسویی', de: 'Espressobraun' },
};

const opticalLabels = { en: 'Optical eyewear', fa: 'عینک طبی', de: 'Optische Brillen' } as const;
const accessoryLabels = { en: 'Accessories', fa: 'لوازم جانبی', de: 'Accessoires' } as const;
const accessoryAliases = new Set(['accessory', 'accessories', 'case', 'chain', 'cloth', 'cleaning', 'gift', 'zubehor', 'zubehör', 'accessoires', 'لوازم', 'جانبی', 'کیف', 'زنجیر', 'دستمال']);
const opticalAliases = new Set(['optical', 'glasses', 'eyewear', 'frame', 'frames', 'brille', 'brillen', 'fassung', 'fassungen', 'عینک', 'طبی', 'فریم']);
const colourAliases: Record<DemoColourKey, readonly string[]> = {
  champagneGold: ['champagne', 'gold', 'golden', 'طلایی', 'طلا', 'gold', 'champagner'],
  midnightBlack: ['black', 'noir', 'مشکی', 'سیاه', 'schwarz', 'schwarze'],
  tortoiseshell: ['tortoise', 'tortoiseshell', 'لاکپشتی', 'لاک‌پشتی', 'schildpatt'],
  roseGold: ['rose', 'rose gold', 'رزگلد', 'roségold'],
  silverTitanium: ['silver', 'titanium', 'titan', 'نقره', 'تیتانیوم', 'silber', 'titanbrille'],
  espressoBrown: ['espresso', 'brown', 'قهوه', 'قهوه‌ای', 'braun'],
};

const accessoryNames = {
  milano: { en: 'VYBERN MILANO', fa: 'وایبرن میلانو', de: 'VYBERN MILANO' },
  aurea: { en: 'VYBERN AUREA', fa: 'وایبرن اورئا', de: 'VYBERN AUREA' },
  seta: { en: 'VYBERN SETA', fa: 'وایبرن ستا', de: 'VYBERN SETA' },
  cura: { en: 'VYBERN CURA', fa: 'وایبرن کورا', de: 'VYBERN CURA' },
  firenze: { en: 'VYBERN FIRENZE', fa: 'وایبرن فلورانسا', de: 'VYBERN FIRENZE' },
  atelier: { en: 'VYBERN ATELIER', fa: 'وایبرن آتلیه', de: 'VYBERN ATELIER' },
} as const;

const accessoryColourLabels: Record<DemoAccessoryColour, Record<'en' | 'fa' | 'de', string>> = {
  espresso: { en: 'Espresso', fa: 'اسپرسویی', de: 'Espresso' },
  champagne: { en: 'Champagne', fa: 'شامپاینی', de: 'Champagner' },
  ivory: { en: 'Ivory', fa: 'عاجی', de: 'Elfenbein' },
  black: { en: 'Black', fa: 'مشکی', de: 'Schwarz' },
};

function normalise(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[‌\s]+/g, ' ').trim().toLocaleLowerCase();
}

function distance(left: string, right: string) {
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let index = 1; index <= left.length; index += 1) {
    let previous = row[0] as number;
    row[0] = index;
    for (let inner = 1; inner <= right.length; inner += 1) {
      const above = row[inner] as number;
      row[inner] = Math.min((row[inner - 1] as number) + 1, above + 1, previous + (left[index - 1] === right[inner - 1] ? 0 : 1));
      previous = above;
    }
  }
  return row[right.length] as number;
}

export function demoCatalog(locale: 'en' | 'fa' | 'de'): CatalogProduct[] {
  const eyewear = demoFeaturedProducts.map((product) => ({
    id: product.id,
    slug: product.id.replace(':', '-'),
    name: product.name,
    description: null,
    price: { amountMinor: Math.min(...product.variants.map((variant) => variant.amountMinor)), currency: 'EUR' },
    category: { slug: 'optical', name: opticalLabels[locale] },
    images: [{ url: product.image, alt: `${product.name} ${opticalLabels[locale]}`, altText: { en: `${product.name} optical eyewear`, fa: `عینک طبی ${product.name}`, de: `${product.name} optische Brille` }, position: 0 }],
    variants: product.variants.map((variant) => ({ id: `${product.id}-${variant.id}`, sku: `${product.id}-${variant.id}`, name: colourLabels[variant.colour][locale], colour: colourLabels[variant.colour][locale], price: { amountMinor: variant.amountMinor, currency: 'EUR' }, availableQuantity: variant.available ? 1 : 0, available: variant.available })),
    tryOn: { available: true, modelUrl: null, modelFormat: null, dimensionsMm: { frameWidth: null, lensWidth: null, bridgeWidth: null, templeLength: null }, calibration: null },
    source: 'demo' as const,
  }));
  const accessories = demoAccessories.map((accessory) => ({
    id: accessory.id,
    slug: accessory.key,
    name: accessoryNames[accessory.key][locale],
    description: null,
    price: { amountMinor: Math.min(...accessory.variants.map((variant) => variant.amountMinor)), currency: 'EUR' },
    category: { slug: 'accessories', name: accessoryLabels[locale] },
    images: [{ url: accessory.image, alt: `${accessoryNames[accessory.key][locale]} ${accessoryLabels[locale]}`, altText: { en: `${accessoryNames[accessory.key].en} accessories`, fa: `لوازم جانبی ${accessoryNames[accessory.key].fa}`, de: `${accessoryNames[accessory.key].de} Accessoires` }, position: 0 }],
    variants: accessory.variants.map((variant) => ({ id: `${accessory.id}-${variant.id}`, sku: `${accessory.id}-${variant.id}`, name: accessoryColourLabels[variant.colour][locale], colour: accessoryColourLabels[variant.colour][locale], price: { amountMinor: variant.amountMinor, currency: 'EUR' }, availableQuantity: variant.available ? 1 : 0, available: variant.available })),
    tryOn: { available: false, modelUrl: null, modelFormat: null, dimensionsMm: { frameWidth: null, lensWidth: null, bridgeWidth: null, templeLength: null }, calibration: null },
    source: 'demo-accessory' as const,
  }));
  return [...eyewear, ...accessories];
}

function score(product: CatalogProduct, query: string) {
  const term = normalise(query);
  if (!term) return 0;
  const name = normalise(product.name ?? '');
  if (name === term) return 1_000;
  if (name.startsWith(term)) return 850;
  const words = term.split(' ');
  const colours = demoFeaturedProducts.find((item) => item.id === product.id)?.variants.map((variant) => variant.colour) ?? [];
  const fields = [name, normalise(product.category.name ?? ''), ...product.variants.flatMap((variant) => [normalise(variant.name), normalise(variant.colour ?? '')])];
  if (product.category.slug === 'accessories' && (accessoryAliases.has(term) || words.some((word) => accessoryAliases.has(word)))) return 650;
  const colourMatch = colours.some((colour) => colourAliases[colour].some((alias) => words.includes(normalise(alias)) || term.includes(normalise(alias))));
  const allWordsSupported = words.length < 2 || words.every((word) => opticalAliases.has(word) || fields.some((field) => field.includes(word)) || colours.some((colour) => colourAliases[colour].some((alias) => normalise(alias) === word)));
  if (!allWordsSupported) return 0;
  if (colourMatch) return 600;
  if (product.category.slug !== 'accessories' && (opticalAliases.has(term) || words.some((word) => opticalAliases.has(word)))) return 650;
  if (fields.some((field) => field.includes(term))) return 550;
  return fields.flatMap((field) => field.split(' ')).some((word) => word.length >= 4 && distance(term, word) <= (term.length > 6 ? 2 : 1)) ? 250 : 0;
}

export function searchDemoCatalog(locale: 'en' | 'fa' | 'de', query: string, page = 1, limit = 24, category = ''): CatalogResult {
  const candidates = demoCatalog(locale).filter((product) => !category || product.category.slug === category);
  const ranked = candidates.map((product) => ({ product, score: query.trim() ? score(product, query) : 1 })).filter((item) => item.score > 0).sort((left, right) => right.score - left.score || (left.product.name ?? '').localeCompare(right.product.name ?? ''));
  const start = (page - 1) * limit;
  return { data: ranked.slice(start, start + limit).map((item) => item.product), meta: { page, limit, total: ranked.length, totalPages: Math.ceil(ranked.length / limit) } };
}

export function demoProductBySlug(locale: 'en' | 'fa' | 'de', slug: string) {
  return demoCatalog(locale).find((product) => product.category.slug !== 'accessories' && product.slug === slug) ?? null;
}
