'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { AuthApiError, authenticatedRequest, getCsrfToken } from '@/lib/auth-client';
import { getProductReviews, type ProductReviewResult } from '@/lib/catalog-client';
import styles from './ProductReviews.module.css';

export function ProductReviews({ slug }: Readonly<{ slug: string }>) {
  const t = useTranslations('Shop');
  const locale = useLocale();
  const [reviews, setReviews] = useState<ProductReviewResult | null>(null);
  const [rating, setRating] = useState(5);
  const [status, setStatus] = useState<'idle' | 'submitting' | 'submitted' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => getProductReviews(slug).then(setReviews).catch(() => setReviews({ data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0, averageRating: null } })), [slug]);
  useEffect(() => { void load(); }, [load]);
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setStatus('submitting'); setError(null);
    try {
      const csrf = getCsrfToken();
      if (!csrf) throw new AuthApiError('UNAUTHENTICATED', t('reviewSignInRequired'), 401);
      await authenticatedRequest(`/products/${encodeURIComponent(slug)}/reviews`, { method: 'POST', headers: { 'x-csrf-token': csrf }, body: JSON.stringify({ rating, title: String(form.get('title') ?? ''), body: String(form.get('body') ?? '') }) });
      event.currentTarget.reset(); setRating(5); setStatus('submitted');
    } catch (cause) {
      setStatus('error');
      setError(cause instanceof AuthApiError ? cause.code === 'REVIEW_PURCHASE_REQUIRED' ? t('reviewPurchaseRequired') : cause.status === 401 ? t('reviewSignInRequired') : cause.code === 'REVIEW_ALREADY_SUBMITTED' ? t('reviewAlreadySubmitted') : t('reviewSubmitError') : t('reviewSubmitError'));
    }
  };
  return <section className={styles.reviews} dir={locale === 'fa' ? 'rtl' : 'ltr'} aria-labelledby="product-reviews">
    <header><p>{t('reviewsEyebrow')}</p><h2 id="product-reviews">{t('reviewsTitle')}</h2>{reviews?.meta.total ? <span>{t('reviewsSummary', { average: reviews.meta.averageRating?.toFixed(1) ?? '—', count: reviews.meta.total })}</span> : null}</header>
    {reviews?.data.length ? <div className={styles.reviewList}>{reviews.data.map((review) => <article key={review.id}><div><strong aria-label={t('reviewRating', { rating: review.rating })}>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</strong><span>{review.authorName}</span></div>{review.title ? <h3>{review.title}</h3> : null}<p>{review.body}</p>{review.verifiedPurchase ? <small>{t('verifiedPurchase')}</small> : null}</article>)}</div> : <p className={styles.noReviews}>{t('noReviews')}</p>}
    <form className={styles.reviewForm} onSubmit={(event) => void submit(event)}>
      <h3>{t('writeReview')}</h3><p>{t('reviewOnlyVerified')}</p>
      <label>{t('reviewRating', { rating })}<select aria-label={t('reviewRating', { rating })} onChange={(event) => setRating(Number(event.target.value))} value={rating}>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
      <label>{t('reviewTitle')}<input maxLength={160} name="title" minLength={3} /></label>
      <label>{t('reviewBody')}<textarea maxLength={2000} minLength={20} name="body" required /></label>
      {error ? <p role="alert">{error}</p> : null}{status === 'submitted' ? <p role="status">{t('reviewSubmitted')}</p> : null}
      <button disabled={status === 'submitting'} type="submit">{status === 'submitting' ? t('reviewSubmitting') : t('submitReview')}</button>
    </form>
  </section>;
}
