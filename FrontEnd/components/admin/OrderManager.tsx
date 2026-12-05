'use client';
import { useCallback, useEffect, useState } from 'react';
import { authenticatedRequest, getCsrfToken } from '@/lib/auth-client';
import styles from './AdminArea.module.css';

type Order = { id: string; status: string; fulfillmentStatus: string; trackingNumber: string | null; total: { amountMinor: number; currency: string }; createdAt: string; customer: { firstName: string | null; lastName: string | null; phone: string } };
export function OrderManager() {
  const [orders, setOrders] = useState<Order[]>([]); const [search, setSearch] = useState(''); const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => authenticatedRequest<{ data: Order[] }>(`/admin/orders?limit=50${search ? `&search=${encodeURIComponent(search)}` : ''}`).then((result) => setOrders(result.data)).catch(() => setError('Orders could not be loaded.')), [search]);
  useEffect(() => { void load(); }, [load]);
  const advance = async (order: Order) => { const trackingNumber = order.fulfillmentStatus === 'PROCESSING' ? prompt('Tracking number') : undefined; const status = order.fulfillmentStatus === 'PROCESSING' ? 'SHIPPED' : 'DELIVERED'; if (status === 'SHIPPED' && !trackingNumber) return; await authenticatedRequest(`/admin/orders/${order.id}/fulfillment`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': getCsrfToken() ?? '' }, body: JSON.stringify({ status, trackingNumber }) }); await load(); };
  return <main className={styles.modulePage}><p className={styles.eyebrow}>Operations</p><h1>Orders & fulfilment</h1><label>Search orders<input aria-label="Search orders" onChange={(event) => setSearch(event.target.value)} placeholder="Order, phone or tracking" value={search}/></label>{error && <p role="alert">{error}</p>}<div className={styles.tableWrap}><table><thead><tr><th>Order</th><th>Customer</th><th>Payment</th><th>Fulfilment</th><th>Total</th><th /></tr></thead><tbody>{orders.map((order) => <tr key={order.id}><td>{order.id.slice(-8)}</td><td>{order.customer.firstName ?? order.customer.phone}</td><td>{order.status}</td><td>{order.fulfillmentStatus}{order.trackingNumber ? ` · ${order.trackingNumber}` : ''}</td><td>{new Intl.NumberFormat().format(order.total.amountMinor)} {order.total.currency}</td><td>{['PROCESSING', 'SHIPPED'].includes(order.fulfillmentStatus) && <button onClick={() => void advance(order).catch(() => setError('Fulfilment could not be updated.'))} type="button">{order.fulfillmentStatus === 'PROCESSING' ? 'Ship' : 'Deliver'}</button>}</td></tr>)}</tbody></table></div></main>;
}
