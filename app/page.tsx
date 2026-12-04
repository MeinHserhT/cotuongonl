import type { Metadata } from 'next';
import { XiangqiClientPage } from '@/components/XiangqiClientPage';
import { SeoHomeSection } from '@/components/SeoHomeSection';

export const metadata: Metadata = {
  alternates: {
    canonical: '/',
    languages: {
      'vi-VN': '/',
    },
  },
};

export default function HomePage() {
  return (
    <>
      <XiangqiClientPage />
      <SeoHomeSection />
    </>
  );
}
