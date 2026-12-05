import { notFound } from 'next/navigation';
import { AdminModuleArea } from '@/components/admin/AdminModuleArea';
import { ReportsManager } from '@/components/admin/ReportsManager';
const sections = ['products', 'promotions', 'collections', 'cms', 'marketing', 'staff', 'categories', 'orders', 'customers', 'support', 'reviews', 'inventory', 'payments', 'shipping', 'settings', 'notifications', 'audit', 'reports'] as const;
export default async function AdminSectionPage({ params }: { params: Promise<{ section: string }> }) { const { section } = await params; if (!sections.includes(section as typeof sections[number])) notFound(); if (section === 'reports') return <ReportsManager />; return <AdminModuleArea section={section as Exclude<typeof sections[number], 'reports'>} />; }
