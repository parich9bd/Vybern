import Header from '@/components/layout/Header';
import { CinematicHero } from '@/components/home/CinematicHero';
import { EyewearServices } from '@/components/home/EyewearServices';
import { FeaturedProducts } from '@/components/home/FeaturedProducts';
import { ArtOfSeeing } from '@/components/home/ArtOfSeeing';
import { AccessoriesShowcase } from '@/components/home/AccessoriesShowcase';
import { VirtualTryOnCta } from '@/components/home/VirtualTryOnCta';
import { FinalExperience } from '@/components/home/FinalExperience';
import { getLocale } from 'next-intl/server';
export default async function HomePage() {
  const locale = await getLocale();
  return (
    <>
      <Header />
      <main><CinematicHero /><EyewearServices /><FeaturedProducts /><ArtOfSeeing /><AccessoriesShowcase /><VirtualTryOnCta /><FinalExperience locale={locale} /></main>
    </>
  );
}
