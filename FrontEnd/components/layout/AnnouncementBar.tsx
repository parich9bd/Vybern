'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import styles from './Header.module.css';
import { getStorefrontCms } from '@/lib/catalog-client';
import { useLocale } from 'next-intl';

const announcementKeys = ['announcement1', 'announcement2', 'announcement3'] as const;

export function AnnouncementBar() {
  const t = useTranslations('Header');
  const [messageIndex, setMessageIndex] = useState(0);
  const [cmsMessage, setCmsMessage] = useState<string | null>(null);
  const locale = useLocale();
  useEffect(() => { void getStorefrontCms(locale).then((response) => setCmsMessage(response.data.find((section) => section.key === 'announcement.bar')?.body ?? null)).catch(() => {}); }, [locale]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setMessageIndex((index) => (index + 1) % announcementKeys.length);
    }, 4_000);

    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <aside className={styles.announcement} aria-label={t('announcements')}>
      <p className={styles.announcementMessage} key={announcementKeys[messageIndex]}>
        {cmsMessage ?? t(announcementKeys[messageIndex])}
      </p>
    </aside>
  );
}
