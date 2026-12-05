'use client';
/* eslint-disable react-hooks/set-state-in-effect -- API-loaded collection data seeds the editable draft. */

import { useEffect, useMemo, useState } from 'react';
import { getAdminProducts, uploadAdminMedia, type AdminProduct } from '@/lib/admin-client';
import { authenticatedRequest, getCsrfToken } from '@/lib/auth-client';
import { productImageUrl } from '@/lib/catalog-client';
import styles from './AdminArea.module.css';

type Locale = 'en' | 'fa' | 'de';
type Translation = { locale: Locale; name: string; description?: string | null };
type Collection = { id: string; slug: string; status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED'; position: number; coverImageUrl: string | null; seoTitle: string | null; seoDescription: string | null; translations: Translation[]; products: Array<{ product: { id: string; slug: string } }> };
type Draft = { slug: string; position: number; coverImageUrl: string; seoTitle: string; seoDescription: string; translations: Record<Locale, { name: string; description: string }> };
const locales: Locale[] = ['en', 'fa', 'de'];
const emptyDraft = (): Draft => ({ slug: '', position: 0, coverImageUrl: '', seoTitle: '', seoDescription: '', translations: { en: { name: '', description: '' }, fa: { name: '', description: '' }, de: { name: '', description: '' } } });
const fromCollection = (item: Collection): Draft => ({ slug: item.slug, position: item.position, coverImageUrl: item.coverImageUrl ?? '', seoTitle: item.seoTitle ?? '', seoDescription: item.seoDescription ?? '', translations: Object.fromEntries(locales.map((locale) => { const value = item.translations.find((translation) => translation.locale === locale); return [locale, { name: value?.name ?? '', description: value?.description ?? '' }]; })) as Draft['translations'] });
const csrfJson = () => ({ 'content-type': 'application/json', 'x-csrf-token': getCsrfToken() ?? '' });
const serialise = (draft: Draft) => ({ slug: draft.slug, position: Number(draft.position), coverImageUrl: draft.coverImageUrl || null, seoTitle: draft.seoTitle || null, seoDescription: draft.seoDescription || null, translations: locales.map((locale) => ({ locale, name: draft.translations[locale].name, description: draft.translations[locale].description || undefined })) });

export function CollectionManager() {
  const [items, setItems] = useState<Collection[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const selected = useMemo(() => items.find((item) => item.id === selectedId) ?? null, [items, selectedId]);
  const load = async () => {
    const [collectionResponse, catalog] = await Promise.all([authenticatedRequest<{ data: Collection[] }>('/admin/collections'), getAdminProducts()]);
    setItems(collectionResponse.data); setProducts(catalog);
    setSelectedId((current) => current && collectionResponse.data.some((item) => item.id === current) ? current : collectionResponse.data[0]?.id ?? null);
  };
  useEffect(() => { void load().catch(() => setError('Collections could not be loaded.')); }, []);
  useEffect(() => { if (selected) { setDraft(fromCollection(selected)); setSelectedProducts(selected.products.map((item) => item.product.id)); } else { setDraft(emptyDraft()); setSelectedProducts([]); } }, [selected]);

  const updateTranslation = (locale: Locale, key: 'name' | 'description', value: string) => setDraft((current) => ({ ...current, translations: { ...current.translations, [locale]: { ...current.translations[locale], [key]: value } } }));
  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setError(null);
    try {
      if (selected) await authenticatedRequest(`/admin/collections/${selected.id}`, { method: 'PATCH', headers: csrfJson(), body: JSON.stringify(serialise(draft)) });
      else { const response = await authenticatedRequest<{ data: { id: string } }>('/admin/collections', { method: 'POST', headers: csrfJson(), body: JSON.stringify(serialise(draft)) }); setSelectedId(response.data.id); }
      await load();
    } catch { setError('Collection could not be saved. Check the required multilingual content.'); } finally { setSaving(false); }
  };
  const saveProducts = async () => { if (!selected) return; setSaving(true); setError(null); try { await authenticatedRequest(`/admin/collections/${selected.id}/products`, { method: 'PUT', headers: csrfJson(), body: JSON.stringify({ productIds: selectedProducts }) }); await load(); } catch { setError('Products could not be updated.'); } finally { setSaving(false); } };
  const uploadCover = async (file: File) => { setSaving(true); setError(null); try { const media = await uploadAdminMedia(file); setDraft((current) => ({ ...current, coverImageUrl: `/api/v1/media/${media.id}/content` })); } catch { setError('Cover image upload failed.'); } finally { setSaving(false); } };
  const action = async (actionName: 'publish' | 'archive' | 'restore') => { if (!selected) return; setSaving(true); try { await authenticatedRequest(`/admin/collections/${selected.id}/${actionName}`, { method: 'POST', headers: { 'x-csrf-token': getCsrfToken() ?? '' } }); await load(); } catch { setError('Collection status could not be updated.'); } finally { setSaving(false); } };
  const move = (index: number, amount: number) => setSelectedProducts((current) => { const target = index + amount; if (target < 0 || target >= current.length) return current; const next = [...current]; [next[index], next[target]] = [next[target], next[index]]; return next; });
  const assignedProducts = selectedProducts.map((id) => products.find((product) => product.id === id)).filter((product): product is AdminProduct => Boolean(product));

  return <main className={styles.modulePage}>
    <p className={styles.eyebrow}>Curated catalogue</p><h1>Collections</h1>{error && <p role="alert">{error}</p>}
    <div className={styles.tableWrap}><table><thead><tr><th>Collection</th><th>Products</th><th>Status</th><th /></tr></thead><tbody>
      {items.map((item) => <tr key={item.id}><td><button type="button" onClick={() => setSelectedId(item.id)}>{item.translations.find((translation) => translation.locale === 'en')?.name ?? item.slug}</button><small>{item.slug}</small></td><td>{item.products.length}</td><td>{item.status}</td><td>{item.status === 'DRAFT' && <button disabled={saving} onClick={() => void action('publish')} type="button">Publish</button>}{item.status === 'ACTIVE' && <button disabled={saving} onClick={() => void action('archive')} type="button">Archive</button>}{item.status === 'ARCHIVED' && <button disabled={saving} onClick={() => void action('restore')} type="button">Restore</button>}</td></tr>)}
    </tbody></table></div>
    <button type="button" onClick={() => setSelectedId(null)}>Create collection</button>
    <form className={styles.productForm} onSubmit={(event) => void save(event)}>
      <h2>{selected ? 'Edit collection' : 'New collection'}</h2>
      <label>Slug<input aria-label="Slug" value={draft.slug} onChange={(event) => setDraft((current) => ({ ...current, slug: event.target.value }))} required /></label>
      <label>Position<input aria-label="Position" min="0" type="number" value={draft.position} onChange={(event) => setDraft((current) => ({ ...current, position: Number(event.target.value) }))} /></label>
      {locales.map((locale) => <fieldset key={locale}><legend>{locale.toUpperCase()} content</legend><label>Name<input aria-label={`${locale} name`} dir={locale === 'fa' ? 'rtl' : undefined} value={draft.translations[locale].name} onChange={(event) => updateTranslation(locale, 'name', event.target.value)} required /></label><label>Description<textarea aria-label={`${locale} description`} dir={locale === 'fa' ? 'rtl' : undefined} value={draft.translations[locale].description} onChange={(event) => updateTranslation(locale, 'description', event.target.value)} /></label></fieldset>)}
      <fieldset><legend>Search engine preview</legend><label>SEO title<input aria-label="SEO title" maxLength={160} value={draft.seoTitle} onChange={(event) => setDraft((current) => ({ ...current, seoTitle: event.target.value }))} /></label><label>SEO description<textarea aria-label="SEO description" maxLength={320} value={draft.seoDescription} onChange={(event) => setDraft((current) => ({ ...current, seoDescription: event.target.value }))} /></label></fieldset>
      <label>Cover image<input aria-label="Cover image" accept="image/jpeg,image/png,image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadCover(file); }} type="file" /></label>
      {draft.coverImageUrl && <><img alt="Collection cover preview" src={productImageUrl(draft.coverImageUrl)} style={{ maxWidth: '18rem', height: 'auto' }} /><button type="button" onClick={() => setDraft((current) => ({ ...current, coverImageUrl: '' }))}>Remove cover image</button></>}
      <button disabled={saving} type="submit">{selected ? 'Save collection' : 'Create collection'}</button>
    </form>
    {selected && <section className={styles.productForm}><h2>Products in this collection</h2><label>Add product<select aria-label="Add product" defaultValue="" onChange={(event) => { const productId = event.currentTarget.value; if (productId && !selectedProducts.includes(productId)) setSelectedProducts((current) => [...current, productId]); event.currentTarget.value = ''; }}><option value="">Choose a product</option>{products.filter((product) => !selectedProducts.includes(product.id)).map((product) => <option key={product.id} value={product.id}>{product.translations.find((translation) => translation.locale === 'en')?.name ?? product.slug} ({product.status})</option>)}</select></label><ol>{assignedProducts.map((product, index) => <li key={product.id}>{product.translations.find((translation) => translation.locale === 'en')?.name ?? product.slug}<button aria-label={`Move ${product.slug} up`} disabled={index === 0 || saving} onClick={() => move(index, -1)} type="button">↑</button><button aria-label={`Move ${product.slug} down`} disabled={index === assignedProducts.length - 1 || saving} onClick={() => move(index, 1)} type="button">↓</button><button aria-label={`Remove ${product.slug}`} disabled={saving} onClick={() => setSelectedProducts((current) => current.filter((id) => id !== product.id))} type="button">Remove</button></li>)}</ol><button disabled={saving} onClick={() => void saveProducts()} type="button">Save product order</button></section>}
  </main>;
}
