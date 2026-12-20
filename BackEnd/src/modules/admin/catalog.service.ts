import { InventoryMovementType, Prisma, PrismaClient, ProductStatus } from '@prisma/client';
import { AppError } from '../../lib/errors.js';
import type { z } from 'zod';
import type { MediaStorage } from '../media/media.storage.js';
import type { createCategorySchema, createProductSchema, createVariantSchema, inventoryAdjustSchema, updateCategorySchema, updateProductSchema, updateVariantSchema } from './catalog.schemas.js';

type CreateProduct = z.infer<typeof createProductSchema>;
type UpdateProduct = z.infer<typeof updateProductSchema>;
type CreateVariant = z.infer<typeof createVariantSchema>;
type UpdateVariant = z.infer<typeof updateVariantSchema>;

export class CatalogAdminService {
  constructor(private readonly prisma: PrismaClient, private readonly mediaStorage?: MediaStorage) {}

  async createCategory(input: z.infer<typeof createCategorySchema>) {
    return this.prisma.category.create({ data: { slug: input.slug, position: input.position, translations: { create: input.translations } } });
  }

  async updateCategory(id: string, input: z.infer<typeof updateCategorySchema>) {
    const category = await this.prisma.category.findUnique({ where: { id } });
    if (!category) throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    return this.prisma.$transaction(async (tx) => {
      if (input.translations) await tx.categoryTranslation.deleteMany({ where: { categoryId: id } });
      return tx.category.update({ data: { ...(input.slug ? { slug: input.slug } : {}), ...(input.position === undefined ? {} : { position: input.position }), ...(input.translations ? { translations: { create: input.translations } } : {}) }, where: { id } });
    });
  }

  async createProduct(input: CreateProduct) {
    const category = await this.prisma.category.findFirst({ where: { id: input.categoryId, isActive: true } });
    if (!category) throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    const tryOn = input.tryOn ? { tryOnAvailable: true, tryOnModelUrl: input.tryOn.modelUrl, tryOnModelFormat: input.tryOn.modelFormat, frameWidthMm: input.tryOn.dimensionsMm.frameWidth, lensWidthMm: input.tryOn.dimensionsMm.lensWidth, bridgeWidthMm: input.tryOn.dimensionsMm.bridgeWidth, templeLengthMm: input.tryOn.dimensionsMm.templeLength, calibration: input.tryOn.calibration as Prisma.InputJsonValue } : {};
    return this.prisma.product.create({ data: { slug: input.slug, sku: input.sku, categoryId: input.categoryId, basePriceMinor: input.basePriceMinor, currency: input.currency, isFeatured: input.isFeatured ?? false, specifications: input.specifications as Prisma.InputJsonValue | undefined, ...tryOn, translations: { create: input.translations } } });
  }

  async getProduct(id: string) {
    const product = await this.prisma.product.findUnique({ where: { id }, include: { category: { include: { translations: true } }, translations: true, images: { orderBy: { position: 'asc' }, include: { mediaAsset: true } }, variants: { orderBy: { createdAt: 'asc' } } } });
    if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
    return product;
  }

  async duplicateProduct(id: string) {
    const source = await this.getProduct(id);
    const suffix = `copy-${Date.now().toString(36)}`;
    return this.prisma.product.create({ data: {
      slug: `${source.slug}-${suffix}`.slice(0, 160), sku: `${source.sku}-${suffix}`.slice(0, 64), categoryId: source.categoryId,
      basePriceMinor: source.basePriceMinor, currency: source.currency, isFeatured: false, specifications: source.specifications ?? undefined,
      translations: { create: source.translations.map((translation) => ({ locale: translation.locale, name: `${translation.name} (copy)`, description: translation.description, material: translation.material })) },
      images: { create: source.images.map((image) => ({ mediaAssetId: image.mediaAssetId, url: image.url, alt: image.alt, position: image.position })) },
      variants: { create: source.variants.map((variant) => ({ sku: `${variant.sku}-${suffix}`.slice(0, 64), name: variant.name, colour: variant.colour, priceMinor: variant.priceMinor, stockOnHand: 0, isActive: variant.isActive })) },
    } });
  }

  async deleteProduct(id: string) {
    const product = await this.prisma.product.findUnique({ where: { id }, select: { id: true, status: true, variants: { select: { id: true, cartItems: { select: { id: true } }, inventoryMovements: { select: { id: true } } } } } });
    if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
    if (product.variants.some((variant) => variant.cartItems.length || variant.inventoryMovements.length)) {
      throw new AppError(409, 'PRODUCT_HAS_HISTORY', 'Products with carts or inventory history must be archived instead of deleted');
    }
    await this.prisma.product.delete({ where: { id } });
  }

  async updateProduct(id: string, input: UpdateProduct) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
    if (input.categoryId) {
      const category = await this.prisma.category.findFirst({ where: { id: input.categoryId, isActive: true } });
      if (!category) throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    }
    return this.prisma.$transaction(async (tx) => {
      if (input.translations) await tx.productTranslation.deleteMany({ where: { productId: id } });
      return tx.product.update({
        where: { id },
        data: {
          ...(input.slug ? { slug: input.slug } : {}), ...(input.sku ? { sku: input.sku } : {}), ...(input.categoryId ? { categoryId: input.categoryId } : {}),
          ...(input.basePriceMinor === undefined ? {} : { basePriceMinor: input.basePriceMinor }), ...(input.currency ? { currency: input.currency } : {}),
          ...(input.isFeatured === undefined ? {} : { isFeatured: input.isFeatured }), ...(input.specifications === undefined ? {} : { specifications: input.specifications as Prisma.InputJsonValue }),
          ...(input.tryOn === undefined ? {} : input.tryOn === null ? { tryOnAvailable: false, tryOnModelUrl: null, tryOnModelFormat: null, frameWidthMm: null, lensWidthMm: null, bridgeWidthMm: null, templeLengthMm: null, calibration: Prisma.JsonNull } : { tryOnAvailable: true, tryOnModelUrl: input.tryOn.modelUrl, tryOnModelFormat: input.tryOn.modelFormat, frameWidthMm: input.tryOn.dimensionsMm.frameWidth, lensWidthMm: input.tryOn.dimensionsMm.lensWidth, bridgeWidthMm: input.tryOn.dimensionsMm.bridgeWidth, templeLengthMm: input.tryOn.dimensionsMm.templeLength, calibration: input.tryOn.calibration as Prisma.InputJsonValue }),
          ...(input.translations ? { translations: { create: input.translations } } : {}),
        },
      });
    });
  }

  async setProductStatus(id: string, status: ProductStatus) {
    if (status === ProductStatus.ACTIVE) {
      const product = await this.prisma.product.findUnique({
        where: { id },
        include: {
          category: { select: { isActive: true } },
          translations: { select: { locale: true, name: true } },
          images: { select: { id: true, mediaAsset: { select: { storageKey: true } } } },
          variants: { where: { isActive: true }, select: { id: true } },
        },
      });
      if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
      const locales = new Set(product.translations.filter((translation) => translation.name.trim()).map((translation) => translation.locale));
      if (!product.category.isActive || !['en', 'fa', 'de'].every((locale) => locales.has(locale)) || product.images.length === 0 || product.variants.length === 0) {
        throw new AppError(400, 'PRODUCT_NOT_READY_TO_PUBLISH', 'Products require an active category, English, Persian and German names, at least one image, and an active variant before publishing');
      }
      if (this.mediaStorage) {
        const mediaStorage = this.mediaStorage;
        try {
          await Promise.all(product.images.flatMap((image) => image.mediaAsset ? [mediaStorage.read(image.mediaAsset.storageKey)] : []));
        } catch {
          throw new AppError(400, 'PRODUCT_IMAGE_UNAVAILABLE', 'Products cannot be published while an uploaded image is missing or inaccessible');
        }
      }
    }
    const result = await this.prisma.product.updateMany({ where: { id }, data: { status } });
    if (result.count !== 1) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
    return this.prisma.product.findUniqueOrThrow({ where: { id } });
  }

  async createVariant(productId: string, input: CreateVariant) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
    return this.prisma.productVariant.create({ data: { productId, ...input, isActive: input.isActive ?? true } });
  }

  async updateVariant(variantId: string, input: UpdateVariant) {
    const variant = await this.prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!variant) throw new AppError(404, 'VARIANT_NOT_FOUND', 'Variant not found');
    return this.prisma.productVariant.update({ where: { id: variantId }, data: input });
  }

  async removeVariant(variantId: string) {
    const variant = await this.prisma.productVariant.findUnique({ where: { id: variantId }, include: { cartItems: { select: { id: true } }, inventoryMovements: { select: { id: true } } } });
    if (!variant) throw new AppError(404, 'VARIANT_NOT_FOUND', 'Variant not found');
    if (variant.cartItems.length || variant.inventoryMovements.length) {
      await this.prisma.productVariant.update({ where: { id: variantId }, data: { isActive: false } });
      return { archived: true };
    }
    await this.prisma.productVariant.delete({ where: { id: variantId } });
    return { archived: false };
  }

  async adjustInventory(variantId: string, actorUserId: string, input: z.infer<typeof inventoryAdjustSchema>) {
    return this.prisma.$transaction(async (tx) => {
      const variant = await tx.productVariant.findUnique({ where: { id: variantId }, select: { id: true, stockOnHand: true } });
      if (!variant) throw new AppError(404, 'VARIANT_NOT_FOUND', 'Variant not found');
      const changed = await tx.$executeRaw`
        UPDATE "ProductVariant" SET "stockOnHand" = "stockOnHand" + ${input.quantityDelta}, "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${variantId} AND "stockOnHand" + ${input.quantityDelta} >= "stockReserved" AND "stockOnHand" + ${input.quantityDelta} >= 0
      `;
      if (changed !== 1) throw new AppError(409, 'INVENTORY_ADJUSTMENT_REJECTED', 'Adjustment would violate reserved inventory');
      const after = await tx.productVariant.findUniqueOrThrow({ where: { id: variantId }, select: { stockOnHand: true, stockReserved: true } });
      await tx.inventoryMovement.create({ data: { variantId, actorUserId, type: input.type as InventoryMovementType, quantityDelta: input.quantityDelta, stockBefore: variant.stockOnHand, stockAfter: after.stockOnHand, reason: input.reason, note: input.note } });
      return { stockOnHand: after.stockOnHand, stockReserved: after.stockReserved, availableQuantity: after.stockOnHand - after.stockReserved };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }
}
