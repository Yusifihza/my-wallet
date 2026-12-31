import type { Metadata } from 'next';
import { AnalyticsView } from '@/components/AnalyticsView';

export const metadata: Metadata = {
  title: 'Analitik Keuangan | My Wallet',
};

export default function AnalyticsPage() {
  return <AnalyticsView />;
}
