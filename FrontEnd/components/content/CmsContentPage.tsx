import Image from 'next/image';
import { Link } from '@/i18n/navigation';
import type { CmsContent } from '@/lib/storefront-cms-server';
import styles from './CmsContentPage.module.css';

export function CmsContentPage({ content, fallbackTitle, fallbackBody, locale }: Readonly<{ content: CmsContent | null; fallbackTitle: string; fallbackBody: string; locale: string }>) {
  return <main className={styles.page} dir={locale === 'fa' ? 'rtl' : 'ltr'}>{content?.imageUrl && <Image alt="" fill priority sizes="100vw" src={content.imageUrl} unoptimized />}<article className={styles.content}><p className={styles.eyebrow}>VYBERN EYEWEAR</p><h1>{content?.heading ?? fallbackTitle}</h1><p>{content?.body ?? fallbackBody}</p>{content?.ctaHref && <Link href={content.ctaHref}>{content.ctaLabel ?? fallbackTitle} <span aria-hidden="true">→</span></Link>}</article></main>;
}
