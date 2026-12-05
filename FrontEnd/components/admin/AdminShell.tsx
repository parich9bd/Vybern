'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { logout } from '@/lib/auth-client';
import { CloseIcon, DashboardIcon, LogoutIcon, MenuIcon, OrdersIcon, SettingsIcon, UserIcon } from '@/components/layout/icons';
import styles from './AdminShell.module.css';

const navigation = [
  ['dashboard', '/admin', DashboardIcon], ['products', '/admin/products', UserIcon], ['promotions', '/admin/promotions', SettingsIcon], ['orders', '/admin/orders', OrdersIcon],
  ['customers', '/admin/customers', UserIcon], ['support', '/admin/support', OrdersIcon], ['reviews', '/admin/reviews', UserIcon], ['inventory', '/admin/inventory', DashboardIcon], ['reports', '/admin/reports', DashboardIcon], ['cms', '/admin/cms', SettingsIcon], ['marketing', '/admin/marketing', SettingsIcon], ['staff', '/admin/staff', UserIcon], ['payments', '/admin/payments', OrdersIcon], ['settings', '/admin/settings', SettingsIcon],
] as const;

export function AdminShell({ children }: Readonly<{ children: ReactNode }>) {
  const t = useTranslations('Admin');
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileNavigationOpen, setIsMobileNavigationOpen] = useState(false);
  const current = useMemo(() => navigation.find(([, href]) => pathname === href || (href !== '/admin' && pathname.startsWith(`${href}/`))), [pathname]);
  const currentLabel = current ? t(current[0]) : t('dashboard');
  const signOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try { await logout(); router.replace('/'); }
    finally { setIsSigningOut(false); }
  };
  return <div className={`${styles.shell} ${isCollapsed ? styles.collapsed : ''} ${isMobileNavigationOpen ? styles.mobileNavigationOpen : ''}`} dir={locale === 'fa' ? 'rtl' : 'ltr'}>
    <aside aria-label={t('control')} className={styles.sidebar}>
      <div className={styles.sidebarTop}><Link aria-label={t('backToStore')} className={styles.brand} href="/"><span>V</span><strong>VYBERN</strong></Link><button aria-label={isCollapsed ? 'Expand navigation' : 'Collapse navigation'} className={styles.collapseButton} onClick={() => setIsCollapsed((value) => !value)} type="button">{isCollapsed ? <MenuIcon /> : <CloseIcon />}</button></div>
      <p className={styles.control}>{t('control')}</p>
      <nav aria-label={t('control')} className={styles.navigation}>{navigation.map(([key, href, Icon]) => <Link aria-current={pathname === href || (href !== '/admin' && pathname.startsWith(`${href}/`)) ? 'page' : undefined} href={href} key={href} onClick={() => setIsMobileNavigationOpen(false)} title={t(key)}><Icon /><span>{t(key)}</span></Link>)}</nav>
      <div className={styles.utility}>
        <Link href="/"><DashboardIcon /><span>{t('backToStore')}</span></Link>
        <Link href="/account"><UserIcon /><span>{t('myAccount')}</span></Link>
        <button disabled={isSigningOut} onClick={() => void signOut()} type="button"><LogoutIcon /><span>{isSigningOut ? t('signingOut') : t('signOut')}</span></button>
      </div>
    </aside>
    <div className={styles.content}><header className={styles.topbar}><button aria-expanded={isMobileNavigationOpen} aria-label="Toggle navigation" className={styles.mobileToggle} onClick={() => setIsMobileNavigationOpen((value) => !value)} type="button"><MenuIcon /></button><div className={styles.breadcrumbs}><span>{t('control')}</span><b>/</b><strong>{currentLabel}</strong></div><Link className={styles.storeLink} href="/">{t('backToStore')} ↗</Link></header>{children}</div>
  </div>;
}
