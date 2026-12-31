import type { Metadata } from 'next';
import { AdvisorView } from '@/components/AdvisorView';

export const metadata: Metadata = {
  title: 'AI Advisor | My Wallet',
};

export default function AdvisorPage() {
  return <AdvisorView />;
}
