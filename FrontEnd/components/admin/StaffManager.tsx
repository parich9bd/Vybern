'use client';

import { useEffect, useState } from 'react';
import { authenticatedRequest, getCsrfToken } from '@/lib/auth-client';
import styles from './AdminArea.module.css';

type Staff = { id: string; phone: string; firstName: string | null; lastName: string | null; role: string; status: string };
type StaffData = { staff: Staff[]; permissions: Record<string, string[]> };

async function loadStaffData(): Promise<StaffData> {
  const [users, rolePermissions] = await Promise.all([authenticatedRequest<{ data: Staff[] }>('/admin/users?limit=100'), authenticatedRequest<{ data: Record<string, string[]> }>('/admin/users/permissions')]);
  return { staff: users.data, permissions: rolePermissions.data };
}

export function StaffManager() {
  const [staff, setStaff] = useState<Staff[]>([]); const [permissions, setPermissions] = useState<Record<string, string[]>>({}); const [error, setError] = useState<string | null>(null);
  const applyData = (data: StaffData) => { setStaff(data.staff); setPermissions(data.permissions); setError(null); };
  const reload = async () => { applyData(await loadStaffData()); };
  useEffect(() => { let active = true; void loadStaffData().then((data) => { if (active) applyData(data); }).catch(() => { if (active) setError('Staff could not be loaded.'); }); return () => { active = false; }; }, []);
  const update = async (user: Staff, change: Record<string, string>) => { await authenticatedRequest(`/admin/users/${user.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json', 'x-csrf-token': getCsrfToken() ?? '' }, body: JSON.stringify(change) }); await reload(); };
  return <main className={styles.modulePage}><p className={styles.eyebrow}>Access control</p><h1>Staff & permissions</h1>{error && <p role="alert">{error}</p>}<div className={styles.tableWrap}><table><thead><tr><th>Staff member</th><th>Role</th><th>Permissions</th><th>Status</th></tr></thead><tbody>{staff.map((user) => <tr key={user.id}><td>{[user.firstName, user.lastName].filter(Boolean).join(' ') || user.phone}<small>{user.phone}</small></td><td><select aria-label={`Role for ${user.phone}`} onChange={(event) => void update(user, { role: event.target.value }).catch(() => setError('Role could not be updated.'))} value={user.role}>{['SUPER_ADMIN', 'ADMIN', 'STAFF', 'SUPPORT'].map((role) => <option key={role}>{role}</option>)}</select></td><td>{(permissions[user.role] ?? []).join(', ') || '—'}</td><td><button onClick={() => void update(user, { status: user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }).catch(() => setError('Status could not be updated.'))} type="button">{user.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</button></td></tr>)}</tbody></table></div></main>;
}
