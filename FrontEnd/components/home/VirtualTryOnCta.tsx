'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Link } from '@/i18n/navigation';
import styles from './VirtualTryOnCta.module.css';
import { useStorefrontCms } from '@/lib/storefront-cms';

gsap.registerPlugin(ScrollTrigger);

export function VirtualTryOnCta() {
  const t = useTranslations('VirtualTryOn');
  const locale = useLocale();
  const sectionRef = useRef<HTMLElement>(null);
  const { section: cms, state: cmsState } = useStorefrontCms(locale, 'home.virtual-try-on');

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const image = section.querySelector<HTMLElement>('[data-vto-image]');
    const copy = section.querySelector<HTMLElement>('[data-vto-copy]');
    if (!image || !copy) return;

    const context = gsap.context(() => {
      gsap.set(copy.children, { autoAlpha: 0, y: 18 });
      gsap.timeline({ scrollTrigger: { trigger: section, start: 'top 78%', once: true } })
        .to(copy.children, { autoAlpha: 1, y: 0, duration: .7, ease: 'power3.out', stagger: .12 });
      if (!window.matchMedia('(max-width: 760px)').matches) {
        gsap.to(image, { yPercent: 4, ease: 'none', scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: .5 } });
      }
    }, section);

    return () => context.revert();
  }, []);

  if (cmsState === 'HIDDEN' || cmsState === 'ARCHIVED' || cmsState === 'DRAFT') return null;

  return <section className={styles.section} ref={sectionRef} aria-labelledby="virtual-try-on-cta-title">
    <div className={styles.imageFrame} aria-hidden="true">
      <picture className={styles.picture}>
        <source media="(max-width: 760px)" srcSet="/images/virtual-try-on/vto-phone-tracking-mobile-v1.webp" type="image/webp" />
        <Image className={styles.image} data-vto-image fill priority={false} quality={86} sizes="100vw" src="/images/virtual-try-on/vto-phone-tracking-desktop-v2.webp" alt="" />
      </picture>
    </div>
    <div className={styles.light} aria-hidden="true" />
    <div className={styles.copy} data-vto-copy dir={locale === 'fa' ? 'rtl' : 'ltr'}>
      <p>{cms?.ctaLabel ?? t('ctaEyebrow')}</p>
      <h2 id="virtual-try-on-cta-title"><span>{cms?.heading ?? t('ctaTitleFirst')}</span><span>{cms?.body ?? t('ctaTitleSecond')}</span></h2>
      <Link href={cms?.ctaHref ?? '/virtual-try-on'}><span>{cms?.ctaLabel ?? t('ctaAction')}</span> <b aria-hidden="true">→</b></Link>
    </div>
  </section>;
}
