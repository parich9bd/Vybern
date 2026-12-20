'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { getPayment } from '@/lib/account-client';

export function PaymentResult() {
  const query = useSearchParams(); const t = useTranslations('PaymentResult');
  const [status, setStatus] = useState(query.get('status') ?? 'failed');
  const paymentId = query.get('paymentId');
  useEffect(() => { if (!paymentId) return; void getPayment(paymentId).then((payment) => setStatus(payment.status.toLowerCase())).catch(() => undefined); }, [paymentId]);
  const key = status === 'succeeded' ? 'succeeded' : status === 'cancelled' ? 'cancelled' : status === 'expired' ? 'expired' : 'failed';
  return <main className="page-shell"><p className="eyebrow">VYBERN</p><h1>{t(`${key}.title`)}</h1><p>{t(`${key}.body`)}</p></main>;
}
