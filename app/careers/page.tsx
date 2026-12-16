import type { Metadata } from 'next';
import CareersClient from '@/components/pages/CareersClient';

export const metadata: Metadata = {
  title: 'রিমোট ডিজিটাল অ্যাসিস্ট্যান্ট নিয়োগ | হিজিবিজি পাবলিশার্স',
  description:
    'HIJIBIJI Publisher-এর ডিজিটাল প্রোজেক্ট ও বুক প্রমোশনের জন্য পার্ট-টাইম ওয়ার্ক ফ্রম হোম রিমোট ডিজিটাল অ্যাসিস্ট্যান্ট নিয়োগ।',
};

export default function CareersPage() {
  return <CareersClient />;
}
