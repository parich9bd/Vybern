'use client';

import { Link } from '@/i18n/navigation';
import styles from './Footer.module.css';

type FooterGroup = Readonly<{ title: string; items: ReadonlyArray<readonly [label: string, href: string]> }>;

export function FooterNavigation({ direction, groups }: Readonly<{ direction: 'ltr' | 'rtl'; groups: ReadonlyArray<FooterGroup> }>) {
  return <div className={styles.navigation}>{groups.map((group) => <details className={styles.group} dir={direction} key={group.title} open><summary>{group.title}</summary><nav aria-label={group.title}>{group.items.map(([label, href]) => <Link href={href} key={href}>{label}</Link>)}</nav></details>)}</div>;
}
