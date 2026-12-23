import type { Metadata } from 'next';
import TeamDashboardClient from '@/components/pages/TeamDashboardClient';

export const metadata: Metadata = {
  title: 'টিম ড্যাশবোর্ড | হিজিবিজি পাবলিশার্স',
  description: 'হিজিবিজি পাবলিশার্স টিম মেম্বারদের দৈনিক কাজের ড্যাশবোর্ড।',
};

export default function TeamDashboardPage() {
  return <TeamDashboardClient />;
}
