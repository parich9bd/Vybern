import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getCmsSection } from '@/lib/storefront-cms-server';
import styles from './OurStory.module.css';

type OurStoryProps = Readonly<{ locale: string }>;

const assets = {
  hero: '/images/our-story/hero-editorial.webp',
  philosophy: '/images/our-story/design-philosophy.webp',
  studio: '/images/our-story/design-studio.webp',
  detail: '/images/our-story/craftsmanship-detail.webp',
  perspective: '/images/our-story/editorial-portrait.webp',
  technology: '/images/our-story/design-technology.webp',
  closing: '/images/our-story/closing-campaign.webp',
} as const;

export async function OurStory({ locale }: OurStoryProps) {
  const [t, cms] = await Promise.all([getTranslations({ locale, namespace: 'OurStory' }), getCmsSection(locale, 'our-story')]);

  return <main className={styles.page} dir="ltr">
    <section className={styles.hero}>
      <Image alt={cms?.heading ?? t('hero.imageAlt')} className={styles.heroImage} fill priority sizes="100vw" src={cms?.imageUrl ?? assets.hero} unoptimized={Boolean(cms?.imageUrl)} />
      <div className={styles.heroShade} />
      <div className={styles.heroContent}>
        <p>{cms?.ctaLabel ?? t('hero.eyebrow')}</p>
        <h1>{cms?.heading ?? t('hero.title')}</h1>
        <span>{cms?.body ?? t('hero.body')}</span>
      </div>
    </section>

    <section className={`${styles.section} ${styles.philosophy}`}>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>01 — {t('philosophy.eyebrow')}</p>
        <h2>{t('philosophy.title')}</h2>
        <p>{t('philosophy.body')}</p>
      </div>
      <figure className={styles.portrait}><Image alt={t('philosophy.imageAlt')} fill sizes="(max-width: 760px) 90vw, 40vw" src={assets.philosophy} /></figure>
    </section>

    <section className={`${styles.section} ${styles.design}`}>
      <figure className={styles.wideImage}><Image alt={t('design.imageAlt')} fill sizes="(max-width: 760px) 100vw, 56vw" src={assets.studio} /></figure>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>02 — {t('design.eyebrow')}</p>
        <h2>{t('design.title')}</h2>
        <p>{t('design.body')}</p>
      </div>
    </section>

    <section className={`${styles.section} ${styles.details}`}>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>03 — {t('details.eyebrow')}</p>
        <h2>{t('details.title')}</h2>
        <p>{t('details.body')}</p>
      </div>
      <figure className={styles.wideImage}><Image alt={t('details.imageAlt')} fill sizes="(max-width: 760px) 100vw, 56vw" src={assets.detail} /></figure>
    </section>

    <section className={`${styles.section} ${styles.perspective}`}>
      <figure className={styles.portrait}><Image alt={t('perspective.imageAlt')} fill sizes="(max-width: 760px) 90vw, 38vw" src={assets.perspective} /></figure>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>04 — {t('perspective.eyebrow')}</p>
        <h2>{t('perspective.title')}</h2>
        <p>{t('perspective.body')}</p>
      </div>
    </section>

    <section className={`${styles.section} ${styles.technology}`}>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>05 — {t('technology.eyebrow')}</p>
        <h2>{t('technology.title')}</h2>
        <p>{t('technology.body')}</p>
      </div>
      <figure className={styles.wideImage}><Image alt={t('technology.imageAlt')} fill sizes="(max-width: 760px) 100vw, 56vw" src={assets.technology} /></figure>
    </section>

    <section className={styles.closing}>
      <Image alt={t('closing.imageAlt')} className={styles.closingImage} fill sizes="100vw" src={assets.closing} />
      <div className={styles.closingShade} />
      <div className={styles.closingContent}>
        <p>{t('closing.eyebrow')}</p>
        <h2>{t('closing.title')}</h2>
        <span>{t('closing.body')}</span>
        <nav aria-label={t('closing.actionsLabel')} className={styles.actions}>
          <Link href={cms?.ctaHref ?? '/shop'}>{cms?.ctaLabel ?? t('closing.explore')}</Link>
          <Link href="/shop">{t('closing.optical')}</Link>
          <Link href={{ pathname: '/shop', query: { category: 'sunglasses' } }}>{t('closing.sunglasses')}</Link>
        </nav>
      </div>
    </section>
  </main>;
}
