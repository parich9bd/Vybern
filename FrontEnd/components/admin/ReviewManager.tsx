'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { authenticatedRequest, getCsrfToken } from '@/lib/auth-client';
import styles from './AdminArea.module.css';

type Review = { id: string; rating: number; title: string | null; body: string; status: 'PENDING' | 'PUBLISHED' | 'REJECTED'; verifiedPurchase: boolean; moderationNote: string | null; createdAt: string; product: { slug: string; translations: Array<{ name: string }> }; author: { phone: string; firstName: string | null; lastName: string | null } };

export function ReviewManager() {
  const t = useTranslations('Admin');
  const [reviews, setReviews] = useState<Review[]>([]);
  const [filter, setFilter] = useState<'PENDING' | 'PUBLISHED' | 'REJECTED'>('PENDING');
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const load = useCallback(() => authenticatedRequest<{ data: Review[] }>(`/admin/reviews?status=${filter}&limit=50`).then((response) => setReviews(response.data)).catch(() => setError(t('reviewsLoadError'))), [filter, t]);
  useEffect(() => { void load(); }, [load]);
  const moderate = async (review: Review, status: 'PUBLISHED' | 'REJECTED') => {
    setBusyId(review.id); setError(null);
    try {
      await authenticatedRequest(`/admin/reviews/${review.id}`, { method: 'PATCH', headers: { 'x-csrf-token': getCsrfToken() ?? '' }, body: JSON.stringify({ status }) });
      await load();
    } catch { setError(t('reviewsUpdateError')); } finally { setBusyId(null); }
  };
  return <main className={styles.modulePage}><p className={styles.eyebrow}>{t('reviewsEyebrow')}</p><h1>{t('reviews')}</h1><div className={styles.ranges}>{(['PENDING', 'PUBLISHED', 'REJECTED'] as const).map((status) => <button aria-pressed={filter === status} key={status} onClick={() => setFilter(status)} type="button">{t(`reviewStatus${status}`)}</button>)}</div>{error ? <p role="alert">{error}</p> : null}<div className={styles.tableWrap}><table><thead><tr><th>{t('reviewProduct')}</th><th>{t('reviewCustomer')}</th><th>{t('reviewRating')}</th><th>{t('reviewContent')}</th><th>{t('reviewPurchase')}</th><th>{t('reviewActions')}</th></tr></thead><tbody>{reviews.map((review) => <tr key={review.id}><td>{review.product.translations[0]?.name ?? review.product.slug}<small>{review.product.slug}</small></td><td>{[review.author.firstName, review.author.lastName].filter(Boolean).join(' ') || review.author.phone}</td><td>{review.rating}/5</td><td><strong>{review.title}</strong><br />{review.body}</td><td>{review.verifiedPurchase ? t('reviewVerified') : '—'}</td><td>{filter === 'PENDING' ? <><button disabled={busyId === review.id} onClick={() => void moderate(review, 'PUBLISHED')} type="button">{t('reviewPublish')}</button><button disabled={busyId === review.id} onClick={() => void moderate(review, 'REJECTED')} type="button">{t('reviewReject')}</button></> : '—'}</td></tr>)}{reviews.length === 0 ? <tr><td colSpan={6}>{t('noReviews')}</td></tr> : null}</tbody></table></div></main>;
}
