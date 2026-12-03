'use client';

import { useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { logout } from '@/lib/auth-client';
import { DashboardIcon, LogoutIcon, OrdersIcon, SettingsIcon, UserIcon } from '@/components/layout/icons';
import styles from './AdminShell.module.css';

const navigation = [
  ['dashboard', '/admin', DashboardIcon], ['products', '/admin/products', UserIcon], ['orders', '/admin/orders', OrdersIcon],
  ['customers', '/admin/customers', UserIcon], ['inventory', '/admin/inventory', DashboardIcon], ['payments', '/admin/payments', OrdersIcon], ['settings', '/admin/settings', SettingsIcon],
] as const;

export function AdminShell({ children }: Readonly<{ children: ReactNode }>) {
  const t = useTranslations('Admin');
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const signOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try { await logout(); router.replace('/'); }
    finally { setIsSigningOut(false); }
  };
  return <div className={styles.shell} dir={locale === 'fa' ? 'rtl' : 'ltr'}>
    <aside aria-label={t('control')} className={styles.sidebar}>
      <Link aria-label={t('backToStore')} className={styles.brand} href="/"><span>V</span><strong>VYBERN</strong></Link>
      <p className={styles.control}>{t('control')}</p>
      <nav aria-label={t('control')} className={styles.navigation}>{navigation.map(([key, href, Icon]) => <Link aria-current={pathname === href ? 'page' : undefined} href={href} key={href}><Icon /><span>{t(key)}</span></Link>)}</nav>
      <div className={styles.utility}>
        <Link href="/"><DashboardIcon /><span>{t('backToStore')}</span></Link>
        <Link href="/account"><UserIcon /><span>{t('myAccount')}</span></Link>
        <button disabled={isSigningOut} onClick={() => void signOut()} type="button"><LogoutIcon /><span>{isSigningOut ? t('signingOut') : t('signOut')}</span></button>
      </div>
    </aside>
    <div className={styles.content}>{children}</div>
  </div>;
}
