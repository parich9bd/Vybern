'use client';

import { useEffect, useRef, useState } from 'react';
import {
  assignProductImage,
  createAdminProduct,
  createAdminVariant,
  getAdminCategories,
  setAdminProductStatus,
  uploadAdminMedia,
  type AdminCategory,
  type ProductInput,
} from '@/lib/admin-client';
import { Link } from '@/i18n/navigation';
import styles from './ProductCreator.module.css';

type Translation = ProductInput['translations'][number];
type PendingImage = { file: File; preview: string };

const initialTranslations: Translation[] = [
  { locale: 'en', name: '', description: '' },
  { locale: 'fa', name: '', description: '' },
  { locale: 'de', name: '', description: '' },
];

export function ProductCreator() {
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [input, setInput] = useState<ProductInput>({ slug: '', sku: '', categoryId: '', basePriceMinor: 0, currency: 'IRR', translations: initialTranslations });
  const [variant, setVariant] = useState({ sku: '', name: '', stockOnHand: 0 });
  const [images, setImages] = useState<PendingImage[]>([]);
  const previewUrls = useRef<string[]>([]);
  const [productId, setProductId] = useState<string | null>(null);
  const [variantCreated, setVariantCreated] = useState(false);
  const [attachedImageKeys, setAttachedImageKeys] = useState<Set<string>>(new Set());
  const [complete, setComplete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getAdminCategories().then(setCategories).catch(() => setError('Categories could not be loaded.'));
  }, []);

  useEffect(() => () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const setTranslation = (locale: Translation['locale'], key: 'name' | 'description', value: string) => {
    setInput((current) => ({ ...current, translations: current.translations.map((translation) => translation.locale === locale ? { ...translation, [key]: value } : translation) }));
  };

  const selectImages = (files: FileList | null) => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    const selected = files ? Array.from(files).map((file) => ({ file, preview: URL.createObjectURL(file) })) : [];
    previewUrls.current = selected.map((image) => image.preview);
    setImages(selected);
    setNotice(null);
    setError(null);
  };

  const imageKey = (image: File) => `${image.name}-${image.lastModified}-${image.size}`;

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      let savedProductId = productId;
      if (!savedProductId) {
        const product = await createAdminProduct({ ...input, basePriceMinor: Number(input.basePriceMinor) });
        savedProductId = product.id;
        setProductId(product.id);
      }
      if (!variantCreated) {
        await createAdminVariant(savedProductId, { ...variant, stockOnHand: Number(variant.stockOnHand) });
        setVariantCreated(true);
      }
      const completedImageKeys = new Set(attachedImageKeys);
      for (const { file } of images) {
        const key = imageKey(file);
        if (completedImageKeys.has(key)) continue;
        const media = await uploadAdminMedia(file);
        await assignProductImage(savedProductId, media.id);
        completedImageKeys.add(key);
        setAttachedImageKeys(new Set(completedImageKeys));
      }
      setComplete(true);
      setNotice('Product, variant and selected images were saved.');
    } catch {
      setError('The product could not be saved. Please review the details and try again.');
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    if (!productId) return;
    setPublishing(true);
    setError(null);
    try {
      await setAdminProductStatus(productId, 'publish');
      setNotice('Product published.');
    } catch {
      setError('The product could not be published. Ensure it has all translations, an image and an active variant.');
    } finally {
      setPublishing(false);
    }
  };

  return <main className={styles.creator}>
    <Link href="/admin/products">← Back to products</Link>
    <h1>Create product</h1>
    <form onSubmit={save}>
      <fieldset disabled={complete || saving}>
        <legend>General information</legend>
        <label>Slug<input aria-label="Slug" value={input.slug} onChange={(event) => setInput((current) => ({ ...current, slug: event.target.value }))} required /></label>
        <label>SKU<input aria-label="SKU" value={input.sku} onChange={(event) => setInput((current) => ({ ...current, sku: event.target.value }))} required /></label>
        <label>Category<select aria-label="Category" value={input.categoryId} onChange={(event) => setInput((current) => ({ ...current, categoryId: event.target.value }))} required><option value="">Select a category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.slug}</option>)}</select></label>
        <label>Price (minor units)<input aria-label="Price (minor units)" min="0" type="number" value={input.basePriceMinor} onChange={(event) => setInput((current) => ({ ...current, basePriceMinor: Number(event.target.value) }))} required /></label>
        <label>Currency<input aria-label="Currency" maxLength={3} value={input.currency} onChange={(event) => setInput((current) => ({ ...current, currency: event.target.value.toUpperCase() }))} required /></label>
      </fieldset>
      <fieldset disabled={complete || saving}>
        <legend>Translations</legend>
        {initialTranslations.map(({ locale }) => <section key={locale} className={styles.translation}>
          <h2>{locale === 'en' ? 'English' : locale === 'fa' ? 'Persian' : 'German'}</h2>
          <label>{locale === 'en' ? 'English name' : locale === 'fa' ? 'Persian name' : 'German name'}<input aria-label={locale === 'en' ? 'English name' : locale === 'fa' ? 'Persian name' : 'German name'} value={input.translations.find((translation) => translation.locale === locale)?.name ?? ''} onChange={(event) => setTranslation(locale, 'name', event.target.value)} required /></label>
          <label>Description<textarea value={input.translations.find((translation) => translation.locale === locale)?.description ?? ''} onChange={(event) => setTranslation(locale, 'description', event.target.value)} /></label>
        </section>)}
      </fieldset>
      <fieldset disabled={complete || saving}>
        <legend>Initial variant</legend>
        <label>Variant SKU<input aria-label="Variant SKU" value={variant.sku} onChange={(event) => setVariant((current) => ({ ...current, sku: event.target.value }))} required /></label>
        <label>Variant name<input aria-label="Variant name" value={variant.name} onChange={(event) => setVariant((current) => ({ ...current, name: event.target.value }))} required /></label>
        <label>Stock on hand<input aria-label="Stock on hand" min="0" type="number" value={variant.stockOnHand} onChange={(event) => setVariant((current) => ({ ...current, stockOnHand: Number(event.target.value) }))} required /></label>
      </fieldset>
      <fieldset disabled={complete || saving}>
        <legend>Images</legend>
        <input accept="image/jpeg,image/png,image/webp" aria-label="Product images" multiple onChange={(event) => selectImages(event.target.files)} type="file" />
        <div className={styles.previews}>{images.map(({ file, preview }) => <img alt="Selected product preview" key={`${file.name}-${file.lastModified}`} src={preview} />)}</div>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!complete ? <button disabled={saving} type="submit">{saving ? 'Saving…' : productId ? 'Retry saving product' : 'Save draft product'}</button> : <button disabled={publishing} onClick={() => void publish()} type="button">{publishing ? 'Publishing…' : 'Publish product'}</button>}
      <Link href="/admin/products">Cancel</Link>
    </form>
  </main>;
}
