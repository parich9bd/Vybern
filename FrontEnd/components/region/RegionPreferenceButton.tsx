'use client';

import type { ReactNode } from 'react';
import { useRegionPreferences } from './RegionPreferenceProvider';
import styles from '../layout/Footer.module.css';

export function RegionPreferenceButton({ children }: Readonly<{ children: ReactNode }>) {
  const { openRegionPreferences } = useRegionPreferences();
  return <button className={styles.region} onClick={openRegionPreferences} type="button">◎ {children} →</button>;
}

export function CookieSettingsButton({ children }: Readonly<{ children: ReactNode }>) {
  const { openCookiePreferences } = useRegionPreferences();
  return <button className={styles.region} onClick={openCookiePreferences} type="button">{children}</button>;
}
