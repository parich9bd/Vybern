'use client';

import Image from 'next/image';
import { useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import styles from './FinalExperience.module.css';

const copy = {
  en: { boutique: ['VISIT OUR BOUTIQUE', 'Experience VYBERN in person.', 'FIND OUR STORE'], care: ['THE ART OF EYEWEAR CARE', 'Preserve the beauty of every detail.', 'DISCOVER CARE GUIDE'], promise: [['Delivered with care.', 'Delivery & Shipping'], ['Shop with confidence.', 'Secure Payments'], ['Your satisfaction matters.', 'Returns & Exchanges'], ['Here for every detail.', 'Dedicated Client Care']], eyebrow: 'VYBERN PRIVÉ', title: 'ENTER THE WORLD OF VYBERN.', body: 'Discover new collections, exclusive releases and stories from the world of VYBERN.', email: 'Your email address', action: 'JOIN THE WORLD OF VYBERN', note: 'By subscribing, you agree to receive VYBERN communications. You can unsubscribe at any time.' },
  fa: { boutique: ['بوتیک وایبرن', 'وایبرن را از نزدیک تجربه کنید.', 'یافتن بوتیک'], care: ['هنر مراقبت از عینک', 'زیبایی هر جزئیات را حفظ کنید.', 'راهنمای مراقبت'], promise: [['با دقت ارسال می‌شود.', 'ارسال و تحویل'], ['با اطمینان خرید کنید.', 'پرداخت امن'], ['رضایت شما مهم است.', 'تعویض و مرجوعی'], ['برای هر جزئیات کنار شما هستیم.', 'پشتیبانی مشتریان']], eyebrow: 'VYBERN PRIVÉ', title: 'به دنیای وایبرن وارد شوید.', body: 'کالکشن‌های جدید، عرضه‌های انحصاری و داستان‌هایی از دنیای وایبرن را کشف کنید.', email: 'نشانی ایمیل شما', action: 'عضویت در دنیای وایبرن', note: 'با عضویت، دریافت پیام‌های وایبرن را می‌پذیرید و هر زمان می‌توانید لغو کنید.' },
  de: { boutique: ['BESUCHEN SIE UNSERE BOUTIQUE', 'Erleben Sie VYBERN persönlich.', 'BOUTIQUE FINDEN'], care: ['DIE KUNST DER BRILLENPFLEGE', 'Bewahren Sie die Schönheit jedes Details.', 'PFLEGELEITFADEN ENTDECKEN'], promise: [['Sorgfältig geliefert.', 'Versand & Lieferung'], ['Mit Vertrauen einkaufen.', 'Sichere Zahlung'], ['Ihre Zufriedenheit zählt.', 'Umtausch & Rückgabe'], ['Für jedes Detail da.', 'Persönlicher Service']], eyebrow: 'VYBERN PRIVÉ', title: 'TRETEN SIE EIN IN DIE WELT VON VYBERN.', body: 'Entdecken Sie neue Kollektionen, exklusive Releases und Geschichten aus der Welt von VYBERN.', email: 'Ihre E-Mail-Adresse', action: 'DER WELT VON VYBERN BEITRETEN', note: 'Mit der Anmeldung stimmen Sie VYBERN-Mitteilungen zu. Abmeldung jederzeit möglich.' },
} as const;

export function FinalExperience() {
  const locale = useLocale() as keyof typeof copy; const t = copy[locale] ?? copy.en;
  const cards = [{ data: t.boutique, href: '/boutique', image: '/images/boutique/boutique-editorial-v1.webp' }, { data: t.care, href: '/eyewear-care', image: '/images/eyewear-care/care-editorial-v1.webp' }];
  return <>
    <section className={styles.cards} aria-label="VYBERN experiences" dir="ltr">{cards.map(({ data, href, image }) => <Link className={styles.card} dir={locale === 'fa' ? 'rtl' : 'ltr'} href={href} key={href}><Image alt="" fill sizes="(max-width: 760px) 100vw, 50vw" src={image}/><div><h2>{data[0]}</h2><p>{data[1]}</p><span>{data[2]} <b>→</b></span></div></Link>)}</section>
    <section className={styles.promise} aria-label="The VYBERN Promise" dir="ltr">{t.promise.map(([body, title], index) => <div dir={locale === 'fa' ? 'rtl' : 'ltr'} key={title}><i aria-hidden="true">{['◌','◇','↗','◒'][index]}</i><strong>{title}</strong><span>{body}</span></div>)}</section>
    <section className={styles.prive} dir="ltr"><div dir={locale === 'fa' ? 'rtl' : 'ltr'}><p>{t.eyebrow}</p><h2>{t.title}</h2><span>{t.body}</span><form onSubmit={(event) => event.preventDefault()}><label className="sr-only" htmlFor="vybern-newsletter">{t.email}</label><input id="vybern-newsletter" name="email" placeholder={t.email} required type="email"/><button type="submit">{t.action} →</button></form><small>{t.note}</small></div><Image alt="" fill sizes="(max-width:760px) 100vw, 50vw" src="/images/eyewear-care/care-editorial-v1.webp"/></section>
  </>;
}
