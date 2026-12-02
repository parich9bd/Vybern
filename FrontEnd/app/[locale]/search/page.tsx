import Header from '@/components/layout/Header';
import { SearchResults } from '@/components/search/SearchResults';

export default async function SearchPage({ searchParams }: Readonly<{ searchParams: Promise<{ q?: string }> }>) {
  const { q = '' } = await searchParams;
  return <><Header /><SearchResults query={q.slice(0, 100)} /></>;
}
