'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import styles from './EyewearServices.module.css';
import { useStorefrontCms } from '@/lib/storefront-cms';

const services = [
  { key: 'exam', hasDescription: false, href: 'services/eye-exam', src: '/images/MiddBanerPic/EyeExamination.png' },
  { key: 'lenses', hasDescription: true, href: 'services/lens-upgrade', src: '/images/MiddBanerPic/LensUpgrade.png' },
] as const;

export function EyewearServices() {
  const t = useTranslations('EyewearServices');
  const locale = useLocale();
  const textDirection = locale === 'fa' ? 'rtl' : 'ltr';
  const { section: exam, state: examState } = useStorefrontCms(locale, 'home.eye-exam');
  const { section: lenses, state: lensesState } = useStorefrontCms(locale, 'home.lens-upgrade');
  const isSuppressed = (state: string) => state === 'HIDDEN' || state === 'ARCHIVED' || state === 'DRAFT';

  return (
    <>
    <section aria-label={t('sectionLabel')} className={styles.services} dir="ltr">
      <div className={styles.grid}>
        {services.filter(({ key }) => !isSuppressed(key === 'exam' ? examState : lensesState)).map(({ key, hasDescription, href, src }) => {
          const cms = key === 'exam' ? exam : lenses;
          return (
          <Link aria-label={cms?.heading ?? t(`${key}.title`)} className={`${styles.card} ${styles[key]}`} href={cms?.ctaHref ?? `/${locale}/${href}`} key={key}>
            <div className={styles.media}>
              <Image alt={cms?.heading ?? t(`${key}.imageAlt`)} fill sizes="(max-width: 760px) 100vw, 50vw" src={cms?.imageUrl ?? src} unoptimized={Boolean(cms?.imageUrl)} />
            </div>
            <div className={styles.content} dir={textDirection}>
              <h2>{cms?.heading ?? t(`${key}.title`)}</h2>
              {(hasDescription || cms?.body) && <p>{cms?.body ?? t(`${key}.description`)}</p>}
              <span className={styles.cta}>
                <span>{cms?.ctaLabel ?? t(`${key}.cta`)}</span>
                <span aria-hidden="true" className={styles.ctaArrow}>→</span>
              </span>
            </div>
          </Link>); })}
      </div>
    </section>
    <section aria-label={t('accessories.sectionLabel')} className={styles.accessories}>
      <Image
        alt={t('accessories.imageAlt')}
        fill
        sizes="100vw"
        src="/images/MiddBanerPic/accessories.png"
      />
      <h2 className={styles.accessoriesHeading} dir={textDirection}>{t('accessories.headline')}</h2>
    </section>
    </>
  );
}
