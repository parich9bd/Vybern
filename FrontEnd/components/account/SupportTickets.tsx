'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { authenticatedRequest, getCsrfToken } from '@/lib/auth-client';
import styles from './AccountArea.module.css';

type Ticket = { id: string; reference: string; subject: string; status: string; priority: string; createdAt: string; updatedAt: string };
type TicketDetail = Ticket & { messages: Array<{ id: string; body: string; createdAt: string; author: { name: string | null; role: string } }> };
const csrfHeaders = () => ({ 'x-csrf-token': getCsrfToken() ?? '' });

export function SupportTickets() {
  const t = useTranslations('Account');
  const [tickets, setTickets] = useState<Ticket[] | null>(null); const [selected, setSelected] = useState<TicketDetail | null>(null); const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const load = useCallback(() => authenticatedRequest<{ data: Ticket[] }>('/support/tickets').then((response) => setTickets(response.data)).catch(() => setError(t('supportLoadError'))), [t]);
  useEffect(() => { void load(); }, [load]);
  const select = async (reference: string) => { try { setSelected((await authenticatedRequest<{ data: TicketDetail }>(`/support/tickets/${reference}`)).data); } catch { setError(t('supportLoadError')); } };
  const create = async (event: React.FormEvent<HTMLFormElement>) => { event.preventDefault(); const form = new FormData(event.currentTarget); setBusy(true); setError(null); try { const ticket = (await authenticatedRequest<{ data: TicketDetail }>('/support/tickets', { method: 'POST', headers: csrfHeaders(), body: JSON.stringify({ subject: form.get('subject'), body: form.get('body') }) })).data; event.currentTarget.reset(); await load(); setSelected(ticket); } catch { setError(t('supportSaveError')); } finally { setBusy(false); } };
  const reply = async (event: React.FormEvent<HTMLFormElement>) => { event.preventDefault(); if (!selected) return; const form = new FormData(event.currentTarget); setBusy(true); setError(null); try { await authenticatedRequest(`/support/tickets/${selected.reference}/messages`, { method: 'POST', headers: csrfHeaders(), body: JSON.stringify({ body: form.get('body') }) }); event.currentTarget.reset(); await select(selected.reference); await load(); } catch { setError(t('supportSaveError')); } finally { setBusy(false); } };
  return <><p className={styles.eyebrow}>{t('support')}</p><h1>{t('supportTitle')}</h1><p className={styles.lead}>{t('supportDescription')}</p>{error ? <p className={styles.error} role="alert">{error}</p> : null}<form className={styles.form} onSubmit={(event) => void create(event)}><label>{t('supportSubject')}<input maxLength={180} minLength={3} name="subject" required /></label><label>{t('supportMessage')}<textarea maxLength={4000} minLength={10} name="body" required /></label><button disabled={busy} type="submit">{t('supportCreate')}</button></form><div className={styles.supportLayout}><div className={styles.list}>{tickets?.map((ticket) => <button className={styles.ticket} key={ticket.id} onClick={() => void select(ticket.reference)} type="button"><strong dir="ltr">{ticket.reference}</strong><span>{ticket.subject}</span><small>{t(`supportStatus${ticket.status}`)}</small></button>)}</div>{selected ? <article className={styles.ticketDetail}><header><strong dir="ltr">{selected.reference}</strong><h2>{selected.subject}</h2><span>{t(`supportStatus${selected.status}`)}</span></header><div className={styles.messages}>{selected.messages.map((message) => <div key={message.id}><small>{message.author.name ?? t('supportTeam')}</small><p>{message.body}</p></div>)}</div>{selected.status !== 'CLOSED' ? <form className={styles.form} onSubmit={(event) => void reply(event)}><label>{t('supportReply')}<textarea maxLength={4000} minLength={1} name="body" required /></label><button disabled={busy} type="submit">{t('supportSend')}</button></form> : null}</article> : null}</div></>;
}
