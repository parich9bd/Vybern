'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useLocale } from 'next-intl';
import { ChevronIcon, SearchIcon } from '@/components/layout/icons';
import { faqCopy } from './content';
import styles from './FaqExperience.module.css';

const categoryIds = ['orders', 'shipping', 'returns', 'products', 'tryOn', 'account', 'care', 'privacy'] as const;

export function FaqExperience() {
  const locale = useLocale();
  const t = faqCopy(locale);
  const categories = t.categories;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof categoryIds)[number] | 'all'>('all');
  const visible = useMemo(() => {
    const phrase = query.trim().toLocaleLowerCase(locale);
    return categoryIds.flatMap((id, categoryIndex) => category !== 'all' && category !== id ? [] : categories[categoryIndex].items.filter((item) => !phrase || `${item.q} ${item.a}`.toLocaleLowerCase(locale).includes(phrase)).map((item, index) => ({ ...item, id: `${id}-${index}`, category: id, categoryTitle: categories[categoryIndex].title })));
  }, [categories, category, locale, query]);
  return <main className={styles.page} dir={locale === 'fa' ? 'rtl' : 'ltr'}>
    <section className={styles.hero}>
      <Image alt={t.imageAlt} className={styles.image} fill priority sizes="(max-width: 760px) 100vw, 48vw" src="/images/our-story/design-philosophy.webp" />
      <div className={styles.heroCopy}><p>{t.eyebrow}</p><h1>{t.title}</h1><span>{t.intro}</span></div>
    </section>
    <section aria-labelledby="faq-explorer-title" className={styles.explorer}>
      <header><p>{t.exploreEyebrow}</p><h2 id="faq-explorer-title">{t.exploreTitle}</h2><span>{t.exploreBody}</span></header>
      <label className={styles.search}><span className="sr-only">{t.searchLabel}</span><SearchIcon /><input onChange={(event) => setQuery(event.target.value)} placeholder={t.searchPlaceholder} type="search" value={query} /></label>
      <nav aria-label={t.categoryLabel} className={styles.categories}><button aria-pressed={category === 'all'} onClick={() => setCategory('all')} type="button">{t.all}</button>{categoryIds.map((id, index) => <button aria-pressed={category === id} key={id} onClick={() => setCategory(id)} type="button">{categories[index].title}</button>)}</nav>
      {visible.length ? <section aria-live="polite" className={styles.list}>{visible.map((item) => <article className={styles.item} key={item.id}><p>{item.categoryTitle}</p><details><summary><span>{item.q}</span><ChevronIcon /></summary><div className={styles.answer}><p>{item.a}</p></div></details></article>)}</section> : <div className={styles.empty} role="status"><h3>{t.emptyTitle}</h3><p>{t.emptyBody}</p><button onClick={() => { setQuery(''); setCategory('all'); }} type="button">{t.clear}</button></div>}
    </section>
    <section className={styles.support}><div><p>{t.supportEyebrow}</p><h2>{t.supportTitle}</h2><span>{t.supportBody}</span></div><Link href={`/${locale}/account/support`}>{t.supportAction}</Link></section>
  </main>;
}
