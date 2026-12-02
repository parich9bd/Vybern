import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';
import { CareGuide } from '@/components/care/CareGuide';
import styles from './page.module.css';

export default async function CarePage() { const t = await getTranslations('EyewearCare'); const locale = await getLocale(); return <main className={styles.page}><section className={styles.hero}><Image alt={t('hero.alt')} fill priority sizes="100vw" src="/images/eyewear-care/care-editorial-v1.webp"/><div className={styles.heroContent} dir={locale === 'fa' ? 'rtl' : 'ltr'}><p>{t('hero.eyebrow')}</p><h1>{t('hero.title')}</h1><span>{t('hero.body')}</span></div></section><CareGuide /></main>; }
