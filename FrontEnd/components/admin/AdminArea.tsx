'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { AuthApiError } from '@/lib/auth-client';
import { getAdminDashboard, type AdminDashboard } from '@/lib/admin-client';
import { ShieldIcon } from '@/components/layout/icons';
import styles from './AdminArea.module.css';

function Bars({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  return <div aria-label="Trend chart" className={styles.bars}>{values.map((value, index) => <i key={index} style={{ height: `${Math.max(5, value / max * 100)}%` }} title={String(value)} />)}</div>;
}

function AreaChart({ values, label }: { values: number[]; label: string }) {
  const [point, setPoint] = useState<number | null>(null); const max = Math.max(...values, 1); const width = 320; const path = values.map((value, index) => `${index ? 'L' : 'M'} ${index / Math.max(values.length - 1, 1) * width} ${120 - value / max * 110}`).join(' ');
  return <><svg aria-label={label} className={styles.areaChart} viewBox="0 0 320 120"><path d={`${path} L 320 120 L 0 120 Z`} /><path className={styles.areaLine} d={path} />{values.map((value, index) => <circle aria-label={`${label} ${index + 1}: ${value}`} cx={index / Math.max(values.length - 1, 1) * width} cy={120 - value / max * 110} key={index} onClick={() => setPoint(index)} r="5" tabIndex={0} />)}</svg>{point !== null && <p className={styles.chartDetail}>{label}: {values[point]}</p>}</>;
}

export function AdminArea() {
  const t = useTranslations('Admin'); const locale = useLocale(); const [data, setData] = useState<AdminDashboard | null>(null); const [denied, setDenied] = useState(false); const [days, setDays] = useState(30);
  useEffect(() => { let active = true; getAdminDashboard(days).then((dashboard) => { if (active) setData(dashboard); }).catch((error) => { if (active) setDenied(error instanceof AuthApiError && error.status === 403); }); return () => { active = false; }; }, [days]);
  if (denied) return <main className={styles.state}><ShieldIcon /><h1>{t('accessDenied')}</h1></main>;
  if (!data) return <main className={styles.state}><p>{t('loading')}</p></main>;
  const cards = [[t('revenue'), data.metrics.realRevenueMinor], ['AOV', data.metrics.averageOrderValueMinor], [t('ordersTotal'), data.metrics.totalOrders], [t('customersTotal'), data.metrics.totalCustomers], [t('activeProducts'), data.metrics.activeProducts], [t('lowStock'), data.metrics.lowStockProducts], [t('pendingOrders'), data.metrics.pendingOrders]];
  return <main className={styles.dashboard} dir={locale === 'fa' ? 'rtl' : 'ltr'}><section className={styles.content}><div className={styles.heading}><div><p className={styles.eyebrow}>{t('control')}</p><h1>{t('dashboard')}</h1></div><div className={styles.ranges}>{[7, 30, 90].map((range) => <button aria-pressed={days === range} key={range} onClick={() => setDays(range)} type="button">{range}d</button>)}</div></div><div className={styles.cards}>{cards.map(([label, value]) => <article key={label}><span>{label}</span><strong>{typeof value === 'number' ? new Intl.NumberFormat(locale).format(value) : value}</strong></article>)}</div><div className={styles.analytics}><section><h2>Revenue</h2><AreaChart label="Revenue" values={data.revenueTrends.real.map((item) => item.amountMinor)} /><small>Mock: {new Intl.NumberFormat(locale).format(data.metrics.mockRevenueMinor)}</small></section><section><h2>Orders</h2><Bars values={data.orderTrends.map((item) => item.count)} /><small>{data.metrics.orderChangePercent ?? 0}% vs previous period</small></section><section><h2>Customer growth</h2><AreaChart label="New customers" values={data.customerGrowth.map((item) => item.count)} /></section><section><h2>Order status</h2>{data.orderStatusDistribution.map((item) => <div className={styles.row} key={item.status}><span>{item.status}</span><strong>{item.count}</strong></div>)}</section><section><h2>Inventory health</h2>{Object.entries(data.inventoryHealth).map(([label, value]) => <div className={styles.row} key={label}><span>{label}</span><strong>{value}</strong></div>)}</section><section><h2>Sales by category</h2>{data.salesByCategory.map((item) => <div className={styles.row} key={item.name}><span>{item.name}</span><strong>{item.amountMinor}</strong></div>)}</section></div><div className={styles.grid}><section><h2>{t('recentOrders')}</h2>{data.recentOrders.map((order) => <div className={styles.row} key={order.id}><span dir="ltr">{order.id.slice(-8)}</span><span>{order.status}</span></div>)}</section><section><h2>Operational alerts</h2>{data.lowStockAlerts.map((alert) => <div className={styles.row} key={alert.id}><span>{alert.product} · {alert.sku}</span><strong>{alert.availableQuantity}</strong></div>)}</section><section><h2>Administrative activity</h2>{data.recentActivity.map((item) => <div className={styles.row} key={item.id}><span>{item.action}</span><span>{new Date(item.createdAt).toLocaleDateString(locale)}</span></div>)}</section><section><h2>{t('topProducts')}</h2>{data.topSellingProducts.map((product) => <div className={styles.row} key={product.productId ?? product.name}>{product.imageUrl && <Image alt="" className={styles.thumb} height={48} src={product.imageUrl} unoptimized width={48}/>}<span>{product.name}</span><strong>{product.quantity}</strong></div>)}</section></div></section></main>;
}
