'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { getCatalog, getStorefrontCollections, productImageUrl, type CatalogProduct, type StorefrontCollection } from '@/lib/catalog-client';
import { ProductCard } from '@/components/product/ProductCard';
import styles from './CollectionsExperience.module.css';

type Perspective = Readonly<{ key: 'timeless' | 'acetate' | 'metals' | 'bold'; image: string; editorial: string; query: string }>;
const perspectives: readonly Perspective[] = [
  { key: 'timeless', image: '/images/collections/timeless-product.webp', editorial: '/images/collections/timeless-editorial.webp', query: 'aurelio' },
  { key: 'acetate', image: '/images/collections/acetate-product.webp', editorial: '/images/collections/acetate-editorial.webp', query: 'lorenzo' },
  { key: 'metals', image: '/images/collections/metals-product.webp', editorial: '/images/collections/metals-editorial.webp', query: 'marcello' },
  { key: 'bold', image: '/images/collections/bold-editorial.webp', editorial: '/images/collections/bold-editorial.webp', query: 'valentino' },
];
const signatures = [
  { name: 'AURELIO', image: '/images/demo-products/aurelio.webp', query: 'aurelio', tone: 'light' },
  { name: 'VALENTINO', image: '/images/demo-products/valentino.webp', query: 'valentino', tone: 'dark' },
  { name: 'VITTORIA', image: '/images/demo-products/vittoria.webp', query: 'vittoria', tone: 'warm' },
] as const;

export function CollectionsExperience() {
  const t = useTranslations('Collections');
  const locale = useLocale();
  const [activeIndex, setActiveIndex] = useState(0);
  const [persisted, setPersisted] = useState<StorefrontCollection[]>([]);
  const [collectionProducts, setCollectionProducts] = useState<Readonly<{ key: string; items: CatalogProduct[] }>>({ key: '', items: [] });
  useEffect(() => { const controller = new AbortController(); void getStorefrontCollections(locale, controller.signal).then((response) => { setPersisted(response.data); setActiveIndex(0); }).catch(() => { /* The established editorial experience remains available if the API is offline. */ }); return () => controller.abort(); }, [locale]);
  const collectionMode = persisted.length > 0;
  const activeCollection = persisted[activeIndex];
  const activeCollectionSlug = activeCollection?.slug;
  const active = perspectives[activeIndex % perspectives.length] as Perspective;
  const catalogueKey = activeCollectionSlug ?? active.query;
  useEffect(() => {
    const controller = new AbortController();
    const request = activeCollectionSlug
      ? getCatalog(locale, { collection: [activeCollectionSlug] }, 'recommended', 1, undefined, controller.signal)
      : getCatalog(locale, {}, 'recommended', 1, active.query, controller.signal);
    void request.then((response) => setCollectionProducts({ key: catalogueKey, items: response.data })).catch(() => setCollectionProducts({ key: catalogueKey, items: [] }));
    return () => controller.abort();
  }, [active.query, activeCollectionSlug, catalogueKey, locale]);
  return <main className={styles.page} dir="ltr">
    <section className={styles.hero}>
      <Image alt={t('hero.imageAlt')} fill priority sizes="100vw" src="/images/collections/hero-collections.webp" />
      <div className={styles.heroShade} />
      <div className={styles.heroCopy} dir={locale === 'fa' ? 'rtl' : 'ltr'}><p>{t('hero.eyebrow')}</p><h1>{t('hero.title')}</h1><span>{t('hero.body')}</span><a href="#explorer">{t('hero.explore')} <b aria-hidden="true">↓</b></a></div>
    </section>

    <section aria-labelledby="explorer-heading" className={styles.explorer} id="explorer">
      <header><p>{t('explorer.eyebrow')}</p><h2 id="explorer-heading">{t('explorer.title')}</h2><span>{t('explorer.intro')}</span></header>
      <div className={styles.explorerGrid}>
        <div aria-label={t('explorer.navigationLabel')} className={styles.selector} role="tablist">
          {(collectionMode ? persisted : perspectives).map((item, index) => <button aria-controls={`perspective-${collectionMode ? (item as StorefrontCollection).slug : (item as Perspective).key}`} aria-selected={activeIndex === index} className={activeIndex === index ? styles.selectorActive : undefined} id={`perspective-tab-${collectionMode ? (item as StorefrontCollection).slug : (item as Perspective).key}`} key={collectionMode ? (item as StorefrontCollection).slug : (item as Perspective).key} onClick={() => setActiveIndex(index)} onFocus={() => setActiveIndex(index)} onMouseEnter={() => setActiveIndex(index)} role="tab" type="button"><span>{String(index + 1).padStart(2, '0')}</span>{collectionMode ? ((item as StorefrontCollection).name ?? (item as StorefrontCollection).slug) : t(`perspectives.${(item as Perspective).key}.title`)}</button>)}
        </div>
        <div className={styles.campaign} id={`perspective-${collectionMode ? activeCollection?.slug : active.key}`} role="tabpanel">
          {collectionMode ? persisted.map((item, index) => <div aria-hidden={activeIndex !== index} className={activeIndex === index ? styles.campaignActive : styles.campaignImage} key={item.slug}>{(item.coverImageUrl ?? item.products[0]?.imageUrl) && <img alt={activeIndex === index ? (item.name ?? item.slug) : ''} src={productImageUrl(item.coverImageUrl ?? item.products[0]?.imageUrl ?? '')} />}</div>) : perspectives.map((item, index) => <div aria-hidden={activeIndex !== index} className={activeIndex === index ? styles.campaignActive : styles.campaignImage} key={item.key}><Image alt={activeIndex === index ? t(`perspectives.${item.key}.imageAlt`) : ''} fill sizes="(max-width: 820px) 100vw, 64vw" src={item.image} /></div>)}
          <div className={styles.campaignCopy} dir={locale === 'fa' ? 'rtl' : 'ltr'}><p>{String(activeIndex + 1).padStart(2, '0')} / {collectionMode ? persisted.length : '04'}</p><h3>{collectionMode ? (activeCollection?.name ?? activeCollection?.slug) : t(`perspectives.${active.key}.title`)}</h3><span>{collectionMode ? activeCollection?.description : t(`perspectives.${active.key}.body`)}</span><Link href={collectionMode ? `/shop?q=${activeCollection?.products.map((product) => product.slug).join(' ') ?? ''}` : `/shop?q=${active.query}`}>{t('explorer.discover')} <b aria-hidden="true">↗</b></Link></div>
        </div>
      </div>
    </section>

    {collectionProducts.key === catalogueKey && collectionProducts.items.length > 0 && <section aria-label="Collection products" className={styles.styles}><div className={styles.styleGrid}>{collectionProducts.items.map((product) => <ProductCard key={product.id} product={product} />)}</div></section>}

    <section aria-labelledby="signature-heading" className={styles.signatures}>
      <header><p>{t('signatures.eyebrow')}</p><h2 id="signature-heading">{t('signatures.title')}</h2></header>
      <div className={styles.signatureGrid}>{signatures.map((product, index) => <Link className={`${styles.signature} ${styles[product.tone]}`} href={`/shop?q=${product.query}`} key={product.name}><span className={styles.signatureImage}><Image alt={t('signatureImageAlt', { name: product.name })} fill sizes="(max-width: 680px) 80vw, 33vw" src={product.image} /></span><span className={styles.signatureMeta}><small>0{index + 1}</small><strong>{product.name}</strong><em>{t(`signatures.${product.name.toLowerCase()}`)}</em><b aria-hidden="true">↗</b></span></Link>)}</div>
    </section>

    <section className={styles.closing}><Image alt={t('closing.imageAlt')} fill sizes="100vw" src="/images/collections/closing-campaign.webp" /><div /><article><p>{t('closing.eyebrow')}</p><h2>{t('closing.title')}</h2><Link href="/shop">{t('closing.action')} <b aria-hidden="true">↗</b></Link></article></section>
  </main>;
}
