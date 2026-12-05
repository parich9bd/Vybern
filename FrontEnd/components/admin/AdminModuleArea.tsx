'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { AuthenticationModal } from '@/components/auth/AuthenticationModal';
import { AuthApiError, authenticatedRequest } from '@/lib/auth-client';
import styles from './AdminArea.module.css';
import { ProductCatalogue } from './ProductCatalogue';
import { PromotionManager } from './PromotionManager';
import { OrderManager } from './OrderManager';
import { CustomerManager } from './CustomerManager';
import { InventoryManager } from './InventoryManager';
import { CategoryManager } from './CategoryManager';
import { PaymentManager } from './PaymentManager';
import { ShippingManager } from './ShippingManager';
import { CollectionManager } from './CollectionManager';
import { StorefrontCmsManager } from './StorefrontCmsManager';
import { MarketingManager } from './MarketingManager';
import { SettingsManager } from './SettingsManager';
import { StaffManager } from './StaffManager';
import { ReviewManager } from './ReviewManager';
import { SupportManager } from './SupportManager';

const modules = { products: '/admin/products', promotions: '/admin/promotions', collections: '/admin/collections', cms: '/admin/cms', marketing: '/admin/marketing/campaigns', staff: '/admin/users', categories: '/admin/categories', orders: '/admin/orders', customers: '/admin/customers', support: '/admin/support/tickets', reviews: '/admin/reviews', inventory: '/admin/inventory', payments: '/admin/payments', shipping: '/admin/shipping-rates', settings: '/admin/settings', notifications: '/admin/notification-outbox', audit: '/admin/audit-logs' } as const;
type Section = keyof typeof modules;
function cell(value: unknown): string { if (value === null || value === undefined) return '—'; if (typeof value === 'string' || typeof value === 'number') return String(value); if (typeof value === 'boolean') return value ? 'Yes' : 'No'; if (Array.isArray(value)) return String(value.length); return '—'; }
export function AdminModuleArea({ section }: { section: Section }) {
  const t = useTranslations('Admin'); const locale = useLocale(); const [rows, setRows] = useState<Record<string, unknown>[] | null>(null); const [state, setState] = useState<'loading' | 'unauthenticated' | 'forbidden' | 'error' | 'ready'>('loading'); const [signInOpen, setSignInOpen] = useState(false); const [requestVersion, setRequestVersion] = useState(0); const signInButtonRef = useRef<HTMLButtonElement>(null);
  const reload = () => {
    setRows(null);
    setState('loading');
    setRequestVersion((version) => version + 1);
  };
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        await authenticatedRequest('/admin/me');
        const response = await authenticatedRequest<{ data: Record<string, unknown>[] | Record<string, unknown> }>(modules[section]);
        if (cancelled) return;
        setRows(Array.isArray(response.data) ? response.data : [response.data]);
        setState('ready');
      } catch (error) {
        if (cancelled) return;
        if (error instanceof AuthApiError && error.status === 401) setState('unauthenticated');
        else if (error instanceof AuthApiError && error.status === 403) setState('forbidden');
        else setState('error');
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [requestVersion, section]);
  const title = section === 'categories' ? 'Categories' : section === 'notifications' ? 'Notifications' : section === 'audit' ? 'Audit logs' : t(section);
  if (section === 'products') return <ProductCatalogue />;
  if (section === 'promotions') return <PromotionManager />;
  if (section === 'orders') return <OrderManager />;
  if (section === 'customers') return <CustomerManager />;
  if (section === 'reviews') return <ReviewManager />;
  if (section === 'support') return <SupportManager />;
  if (section === 'inventory') return <InventoryManager />;
  if (section === 'categories') return <CategoryManager />;
  if (section === 'payments') return <PaymentManager />;
  if (section === 'shipping') return <ShippingManager />;
  if (section === 'collections') return <CollectionManager />;
  if (section === 'cms') return <StorefrontCmsManager />;
  if (section === 'marketing') return <MarketingManager />;
  if (section === 'settings') return <SettingsManager />;
  if (section === 'staff') return <StaffManager />;
  if (state === 'unauthenticated') return <><main className={styles.state}><h1>{t('signInRequired')}</h1><p>{t('signInDescription')}</p><button onClick={() => setSignInOpen(true)} ref={signInButtonRef} type="button">{t('signIn')}</button></main><AuthenticationModal isOpen={signInOpen} onAuthenticated={() => { setSignInOpen(false); reload(); }} onClose={() => setSignInOpen(false)} returnFocusRef={signInButtonRef} /></>;
  if (state === 'forbidden') return <main className={styles.state}><h1>{t('accessDenied')}</h1><p>{t('accessDeniedDescription')}</p></main>; if (state === 'error') return <main className={styles.state}><h1>{t('loadError')}</h1><p>{t('loadErrorDescription')}</p><button onClick={reload} type="button">{t('retry')}</button></main>; if (state === 'loading' || !rows) return <main className={styles.state}><p>{t('loading')}</p></main>;
  const columns = rows[0] ? Object.keys(rows[0]).filter((key) => !['id', 'translations', 'variants', 'specifications', 'customer', 'category', 'actor'].includes(key)).slice(0, 7) : [];
  return <main className={styles.modulePage} dir={locale === 'fa' ? 'rtl' : 'ltr'}><Link className={styles.backLink} href="/admin">← {t('dashboard')}</Link><p className={styles.eyebrow}>{t('control')}</p><h1>{title}</h1>{rows.length === 0 ? <p className={styles.empty}>{t('noData')}</p> : <div className={styles.tableWrap}><table><thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={String(row.id ?? index)}>{columns.map((column) => <td key={column}>{cell(row[column])}</td>)}</tr>)}</tbody></table></div>}</main>;
}
