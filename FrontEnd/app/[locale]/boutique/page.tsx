import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import styles from './page.module.css';

export default async function BoutiquePage() {
  const [t, locale] = await Promise.all([getTranslations('Boutique'), getLocale()]);
  const textDirection = locale === 'fa' ? 'rtl' : 'ltr';
  return <main className={styles.page} dir="ltr"><section className={styles.hero}><Image alt={t('hero.alt')} fill priority sizes="100vw" src="/images/boutique/boutique-editorial-v1.webp"/><div className={styles.heroCopy} dir={textDirection}><p>{t('hero.eyebrow')}</p><h1>{t('hero.title')}</h1><span>{t('hero.body')}</span></div></section><section className={styles.intro} dir={textDirection}><p>{t('intro.eyebrow')}</p><h2>{t('intro.title')}</h2><span>{t('intro.body')}</span></section><section className={styles.consultation}><div className={styles.image}><Image alt={t('consultation.alt')} fill sizes="(max-width: 760px) 100vw, 50vw" src="/images/boutique/boutique-consultation-editorial-v1.webp"/></div><div className={styles.copy} dir={textDirection}><p>{t('consultation.eyebrow')}</p><h2>{t('consultation.title')}</h2><span>{t('consultation.body')}</span><dl><div><dt>{t('styling.title')}</dt><dd>{t('styling.body')}</dd></div><div><dt>{t('fitting.title')}</dt><dd>{t('fitting.body')}</dd></div><div><dt>{t('craft.title')}</dt><dd>{t('craft.body')}</dd></div></dl><Link href="/collections">{t('action')} <span aria-hidden="true">→</span></Link></div></section></main>;
}
