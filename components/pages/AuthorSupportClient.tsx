'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  BookOpenCheck,
  BookOpen,
  Feather,
  Globe,
  Copyright,
  ShieldCheck,
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Lock,
  ExternalLink,
  ArrowLeft,
  ArrowDown,
  User,
  Phone,
  Mail,
  BookMarked,
  Layers,
  Hash,
  Printer,
  CalendarClock,
  X,
  Search,
  MessageCircle,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { PolicyModal, PolicyType } from '@/components/PolicyModal';
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from '@/lib/supabase';

const ANKUR_FEE = 690;
const AGRODUT_RATE_PER_PAGE = 50;
const AGRODUT_MIN_PAGES = 32;
const AGRODUT_DEFAULT_PAGES = 64;
const SOHOJATRI_POEM_RATE = 50;
const SOHOJATRI_PROSE_RATE = 300;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

function formatINR(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

const GENRE_OPTIONS = [
  'উপন্যাস',
  'গল্প সংকলন',
  'কবিতা',
  'প্রবন্ধ',
] as const;

const PUBLISHING_MODELS = [
  {
    value: 'Ankur',
    label: 'অঙ্কুর — নিজস্ব গতিতে স্বপ্ন প্রকাশ',
    shortLabel: 'অঙ্কুর',
    englishLabel: 'Ankur',
    tagline: 'নিজস্ব গতিতে স্বপ্ন প্রকাশ',
    description: 'ধীরেসুস্থে ও সহজ শর্তে নিজের বই প্রকাশ করতে চান এমন লেখকদের জন্য।',
    stampImage: '/assets/stamps/ankur.png',
    stampAlt: 'অঙ্কুর (Ankur) প্রকাশনা মডেলের ভিন্টেজ স্ট্যাম্প প্রতীক',
    bullets: [
      'অনবোর্ডিং ও মূল্যায়ন ফি: ₹৬৯০',
      '৯০ দিনের প্রোমোশন ক্যাম্পেইন',
      '২টি কমপ্লিমেন্টারি কপি • ১০% রয়্যালটি',
      '৩ মাসে কাজ শুরু না হলে ফি রিফান্ড',
    ],
  },
  {
    value: 'Agrodut',
    label: 'অগ্রদূত — দ্রুত প্রকাশে প্রফেশনাল হাত',
    shortLabel: 'অগ্রদূত',
    englishLabel: 'Agrodut',
    tagline: 'দ্রুত প্রকাশে প্রফেশনাল হাত',
    description: 'প্রফেশনাল এডিটিং, কভার ও দ্রুত প্রোডাকশনে বই প্রকাশের জন্য।',
    stampImage: '/assets/stamps/agrodut.png',
    stampAlt: 'অগ্রদূত (Agrodut) প্রকাশনা মডেলের ভিন্টেজ স্ট্যাম্প প্রতীক',
    bullets: [
      'প্রতি পাতা মাত্র ₹৫০ (সব খরচ সহ)',
      '৩০ দিনে প্রিন্টে প্রেরণ • ৫টি লেখক কপি',
      'নিট উদ্বৃত্তের ৪০% রয়্যালটি',
      'কভার, প্রুফ, DTP ও ISBN সহ',
    ],
  },
  {
    value: 'Sohojatri',
    label: 'সহযাত্রী — যৌথ সাহিত্যযাত্রার আঙিনা',
    shortLabel: 'সহযাত্রী',
    englishLabel: 'Sahojatri',
    tagline: 'যৌথ সাহিত্যযাত্রার আঙিনা',
    description: 'যৌথ সংকলন ও কো-পাবলিশিং সাহিত্যযাত্রার জন্য।',
    stampImage: '/assets/stamps/sohojatri.png',
    stampAlt: 'সহযাত্রী (Sahojatri) প্রকাশনা মডেলের ভিন্টেজ স্ট্যাম্প প্রতীক',
    bullets: [
      'কবিতা ₹৫০/টি | গদ্য ₹৩০০/১৫০০ শব্দ',
      'যৌথ সংকলন ও POD মুদ্রণ',
      '১টি কমপ্লিমেন্টারি কপি + সার্টিফিকেট',
      '৩ মাসে ‘অগ্রদূত’-এ ফি অ্যাডজাস্টমেন্ট',
    ],
  },
] as const;

const COMMON_FEATURES = [
  {
    title: '১০০% প্রকাশনা ব্যয় বহন',
    detail: 'ISBN, প্রুফরিডিং, কভার ডিজাইন, ডিটিপি',
    icon: ShieldCheck,
  },
  {
    title: 'Print-on-Demand (POD)',
    detail: 'বাল্ক ছাপার চাপ নেই',
    icon: Printer,
  },
  {
    title: 'নিজস্ব অনলাইন পোর্টাল',
    detail: 'hijibiji.ai.studio-তে বিক্রয় ও ট্র্যাকিং',
    icon: Globe,
  },
  {
    title: 'মূল কপিরাইট লেখকের',
    detail: '১০০% মেধাস্বত্ব মালিকানা',
    icon: Copyright,
  },
] as const;

interface SubmissionRecord {
  id: string;
  submission_code: string;
  author_name: string;
  whatsapp: string;
  email: string;
  manuscript_title: string;
  genre: string;
  publishing_model?: string | null;
  amount?: number | null;
  page_or_word_count?: string | null;
  file_url?: string | null;
  payment_status: string;
  transaction_id?: string | null;
  review_status?: string;
  created_at?: string;
  refund_deadline?: string;
  declaration_accepted?: boolean | null;
  declaration_timestamp?: string | null;
}

function getRecordAmount(record?: SubmissionRecord | null): number | null {
  if (!record) return null;
  if (typeof record.amount === 'number' && Number.isFinite(record.amount) && record.amount > 0) {
    return record.amount;
  }
  if (record.publishing_model === 'Ankur') {
    return ANKUR_FEE;
  }
  return null;
}

async function ensureCashfreeSdkLoaded(): Promise<NonNullable<Window['Cashfree']>> {
  if (typeof window === 'undefined') {
    throw new Error('Browser environment required');
  }
  if (window.Cashfree) {
    return window.Cashfree;
  }
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://sdk.cashfree.com/js/v3/cashfree.js"]'
    );
    if (existing) {
      const check = () => {
        if (window.Cashfree) resolve();
        else setTimeout(check, 100);
      };
      setTimeout(check, 100);
      setTimeout(() => reject(new Error('Cashfree SDK load timeout')), 8000);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.onload = () => {
      if (window.Cashfree) resolve();
      else reject(new Error('Cashfree SDK did not initialize'));
    };
    script.onerror = () => reject(new Error('Failed to load Cashfree SDK'));
    document.head.appendChild(script);
  });
  if (!window.Cashfree) {
    throw new Error('Cashfree SDK unavailable');
  }
  return window.Cashfree;
}

function generateSubmissionCode(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `HJB-ASP-${digits}`;
}

const GOOGLE_SCRIPT_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbwdNv_77Xw383VDQlL5X5yDFDa6yyAP34hlqVN1nldsURxBlR9GqVyNM7-61j5gYuPLAw/exec';

function sendSubmissionToGoogleSheet(record: {
  submission_code?: string | null;
  author_name?: string | null;
  manuscript_title?: string | null;
  publishing_model?: string | null;
  amount?: number | null;
}) {
  try {
    const payload = {
      submission_code: record.submission_code || '',
      author_name: record.author_name || '',
      book_title: record.manuscript_title || '',
      submitted_date: new Date().toISOString().split('T')[0],
      isbn: 'Applied',
      publishing_model: record.publishing_model || '',
      amount:
        typeof record.amount === 'number' && Number.isFinite(record.amount)
          ? record.amount
          : 0,
    };

    void fetch(GOOGLE_SCRIPT_WEBHOOK_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
    }).catch(() => {
      // Never block or break the user's upload or payment flow
    });
  } catch {
    // Never block or break the user's upload or payment flow
  }
}

export default function AuthorSupportClient() {
  // Form fields
  const [selectedModel, setSelectedModel] = useState('');
  const [agrodutPages, setAgrodutPages] = useState<string>(String(AGRODUT_DEFAULT_PAGES));
  const [sohojatriType, setSohojatriType] = useState<'poem' | 'prose'>('poem');
  const [sohojatriPoemCount, setSohojatriPoemCount] = useState<string>('1');
  const [sohojatriProseSlots, setSohojatriProseSlots] = useState<string>('1');
  const [authorName, setAuthorName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [manuscriptTitle, setManuscriptTitle] = useState('');
  const [genre, setGenre] = useState<string>(GENRE_OPTIONS[0]);
  const [pageOrWordCount, setPageOrWordCount] = useState('');
  const [manuscriptFile, setManuscriptFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  // Derived dynamic pricing based on selected model
  const parsedAgrodutPages = parseInt(agrodutPages, 10);
  const validAgrodutPages =
    Number.isFinite(parsedAgrodutPages) && parsedAgrodutPages >= AGRODUT_MIN_PAGES
      ? parsedAgrodutPages
      : 0;
  const parsedPoemCount = parseInt(sohojatriPoemCount, 10);
  const validPoemCount =
    Number.isFinite(parsedPoemCount) && parsedPoemCount >= 1 ? parsedPoemCount : 0;
  const parsedProseSlots = parseInt(sohojatriProseSlots, 10);
  const validProseSlots =
    Number.isFinite(parsedProseSlots) && parsedProseSlots >= 1 ? parsedProseSlots : 0;

  const calculatedAmount =
    selectedModel === 'Ankur'
      ? ANKUR_FEE
      : selectedModel === 'Agrodut'
        ? validAgrodutPages * AGRODUT_RATE_PER_PAGE
        : selectedModel === 'Sohojatri'
          ? sohojatriType === 'poem'
            ? validPoemCount * SOHOJATRI_POEM_RATE
            : validProseSlots * SOHOJATRI_PROSE_RATE
          : 0;
  const formattedAmount = calculatedAmount > 0 ? formatINR(calculatedAmount) : '';

  // Submission / Payment / Receipt state
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingSession, setPendingSession] = useState<{
    record: SubmissionRecord;
    paymentSessionId: string;
    cashfreeOrderId: string;
  } | null>(null);
  // Step 2: Post-payment manuscript upload state
  const [uploadingManuscript, setUploadingManuscript] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [confirmingPaid, setConfirmingPaid] = useState(false);
  const [receipt, setReceipt] = useState<SubmissionRecord | null>(null);

  // Paid submission lookup / re-upload recovery state
  const [showRecoveryBox, setShowRecoveryBox] = useState(false);
  const [recoveryQuery, setRecoveryQuery] = useState('');
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  // UI Helpers
  const [activePolicy, setActivePolicy] = useState<PolicyType>(null);
  const [showWhatsappTooltip, setShowWhatsappTooltip] = useState(true);
  const [cartCount] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('hijibiji_cart');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            return parsed.reduce((sum, item) => sum + (Number(item?.qty) || 1), 0);
          }
        }
      } catch {}
    }
    return 0;
  });

  // Handle return from Cashfree checkout (?submission_code=HJB-ASP-XXXX or ?order_id=HJB-ASP-XXXX)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const returnedCode =
      params.get('submission_code') ||
      (params.get('order_id')?.startsWith('HJB-ASP-') ? params.get('order_id') : null);

    if (!returnedCode) return;

    let cancelled = false;

    async function verifyReturnedSubmission(code: string) {
      try {
        const { data } = await supabase
          .from('author_submissions')
          .select('*')
          .eq('submission_code', code)
          .maybeSingle();

        if (cancelled || !data) return;

        const txId =
          params.get('transaction_id') ||
          params.get('cf_payment_id') ||
          data.transaction_id ||
          `CF-${code}-${Date.now().toString().slice(-6)}`;

        let updatedRecord = data as SubmissionRecord;
        if (data.payment_status !== 'Paid') {
          const { data: updated } = await supabase
            .from('author_submissions')
            .update({
              payment_status: 'Paid',
              transaction_id: txId,
            })
            .eq('id', data.id)
            .select('*')
            .maybeSingle();
          if (updated) {
            updatedRecord = updated as SubmissionRecord;
          } else {
            updatedRecord = { ...updatedRecord, payment_status: 'Paid', transaction_id: txId };
          }
          sendSubmissionToGoogleSheet(updatedRecord);
        }

        if (!cancelled) {
          setReceipt(updatedRecord);
          window.history.replaceState({}, '', '/author-support');
        }
      } catch (err) {
        console.warn('Error verifying returned author submission:', err);
      }
    }

    verifyReturnedSubmission(returnedCode.trim());
    return () => {
      cancelled = true;
    };
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    setUploadError(null);
    const file = e.target.files?.[0] || null;
    if (!file) {
      setManuscriptFile(null);
      return;
    }

    const lowerName = file.name.toLowerCase();
    const isValidExt =
      lowerName.endsWith('.doc') ||
      lowerName.endsWith('.docx') ||
      lowerName.endsWith('.pdf');
    if (!isValidExt) {
      setFileError('শুধুমাত্র .doc, .docx বা .pdf ফরম্যাটের ফাইল গ্রহণ করা হয়।');
      setManuscriptFile(null);
      e.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFileError('ফাইলের সাইজ সর্বোচ্চ 10MB হতে হবে। অনুগ্রহ করে ছোট ফাইল দিন।');
      setManuscriptFile(null);
      e.target.value = '';
      return;
    }

    setManuscriptFile(file);
  };

  const handleManuscriptUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receipt) return;
    setUploadError(null);
    setFileError(null);

    if (!manuscriptFile) {
      setFileError('অনুগ্রহ করে আপনার পাণ্ডুলিপির .doc, .docx বা .pdf ফাইল নির্বাচন করুন।');
      return;
    }

    setUploadingManuscript(true);
    try {
      const fileExt = (manuscriptFile.name.split('.').pop() || 'docx').toLowerCase();
      const safeFileName = `${receipt.submission_code}-${Date.now()}.${fileExt}`;

      const { error: uploadErr } = await supabase.storage
        .from('manuscripts')
        .upload(safeFileName, manuscriptFile, {
          contentType:
            fileExt === 'pdf'
              ? 'application/pdf'
              : manuscriptFile.type ||
                (fileExt === 'doc'
                  ? 'application/msword'
                  : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
          upsert: true,
        });

      if (uploadErr) {
        throw new Error(`পাণ্ডুলিপি আপলোড করা যায়নি: ${uploadErr.message}`);
      }

      const { data: publicUrlData } = supabase.storage
        .from('manuscripts')
        .getPublicUrl(safeFileName);
      const fileUrl = publicUrlData.publicUrl;

      const { data: updatedRow, error: updateErr } = await supabase
        .from('author_submissions')
        .update({ file_url: fileUrl })
        .eq('id', receipt.id)
        .select('*')
        .maybeSingle();

      if (updateErr) {
        throw new Error(`ডেটাবেসে ফাইলের তথ্য সংরক্ষণ করা যায়নি: ${updateErr.message}`);
      }

      const savedRecord: SubmissionRecord = {
        ...((updatedRow as SubmissionRecord) || receipt),
        file_url: fileUrl,
        publishing_model:
          (updatedRow as SubmissionRecord | null)?.publishing_model ||
          receipt.publishing_model ||
          selectedModel ||
          null,
        amount:
          (updatedRow as SubmissionRecord | null)?.amount ??
          receipt.amount ??
          (calculatedAmount > 0 ? calculatedAmount : null),
      };
      sendSubmissionToGoogleSheet(savedRecord);

      setUploadedFileName(manuscriptFile.name);
      setReceipt(savedRecord);
      setManuscriptFile(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      console.error('Manuscript upload error:', err);
      setUploadError(
        err?.message || 'পাণ্ডুলিপি আপলোড করতে ত্রুটি হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
      );
    } finally {
      setUploadingManuscript(false);
    }
  };

  const markSubmissionAsPaid = async (
    record: SubmissionRecord,
    cashfreeOrderId?: string | null,
    explicitTxId?: string | null
  ): Promise<SubmissionRecord> => {
    const txId =
      explicitTxId ||
      cashfreeOrderId ||
      record.transaction_id ||
      `CF-${record.submission_code}-${Date.now().toString().slice(-6)}`;

    const { data: updated, error } = await supabase
      .from('author_submissions')
      .update({
        payment_status: 'Paid',
        transaction_id: txId,
      })
      .eq('id', record.id)
      .select('*')
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    const paidRecord: SubmissionRecord = {
      ...((updated as SubmissionRecord) || record),
      payment_status: 'Paid',
      transaction_id: txId,
      publishing_model:
        (updated as SubmissionRecord | null)?.publishing_model ||
        record.publishing_model ||
        selectedModel ||
        null,
      amount:
        (updated as SubmissionRecord | null)?.amount ??
        record.amount ??
        (calculatedAmount > 0 ? calculatedAmount : null),
    };

    sendSubmissionToGoogleSheet(paidRecord);

    return paidRecord;
  };

  const verifyCashfreeOrderStatus = async (
    orderId: string
  ): Promise<{ isPaid: boolean; transactionId: string | null }> => {
    const cleanOrderId = orderId.trim();
    if (!cleanOrderId) return { isPaid: false, transactionId: null };

    const parseVerificationResponse = (data: any): { isPaid: boolean; transactionId: string | null } => {
      if (!data || typeof data !== 'object') {
        return { isPaid: false, transactionId: null };
      }

      const rawStatus = String(
        data.order_status ||
          data.orderStatus ||
          data.payment_status ||
          data.paymentStatus ||
          data.status ||
          data.data?.order_status ||
          data.data?.payment_status ||
          ''
      )
        .trim()
        .toUpperCase();

      const paymentsList = Array.isArray(data.payments)
        ? data.payments
        : Array.isArray(data.data?.payments)
        ? data.data.payments
        : [];

      const successfulPayment = paymentsList.find(
        (p: any) =>
          String(p?.payment_status || p?.status || '')
            .trim()
            .toUpperCase() === 'SUCCESS' ||
          String(p?.payment_status || p?.status || '')
            .trim()
            .toUpperCase() === 'PAID'
      );

      const isPaid =
        rawStatus === 'PAID' ||
        rawStatus === 'SUCCESS' ||
        data.isPaid === true ||
        data.paid === true ||
        Boolean(successfulPayment);

      const txCandidate =
        successfulPayment?.cf_payment_id ||
        successfulPayment?.bank_reference ||
        successfulPayment?.payment_message ||
        data.cf_payment_id ||
        data.transaction_id ||
        data.payment_id ||
        data.paymentMessage ||
        data.bank_reference ||
        data.data?.cf_payment_id ||
        data.data?.transaction_id ||
        data.order_id ||
        cleanOrderId;

      return {
        isPaid,
        transactionId: txCandidate ? String(txCandidate) : cleanOrderId,
      };
    };

    const payload = JSON.stringify({
      order_id: cleanOrderId,
      submission_code: cleanOrderId,
    });

    // 1. Try Next.js API route /api/verify-cashfree-order
    try {
      const apiRes = await fetch('/api/verify-cashfree-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      });
      if (apiRes.ok) {
        const apiData = await apiRes.json().catch(() => null);
        const parsed = parseVerificationResponse(apiData);
        if (parsed.isPaid) return parsed;
        if (apiData && (apiData.order_status || apiData.payment_status || apiData.status)) {
          return parsed;
        }
      }
    } catch (apiErr) {
      console.warn('Local /api/verify-cashfree-order failed, trying Supabase Edge Function:', apiErr);
    }

    // 2. Fallback to Supabase Edge Function verify-cashfree-order
    try {
      const edgeRes = await fetch(`${SUPABASE_URL}/functions/v1/verify-cashfree-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: payload,
      });
      if (edgeRes.ok) {
        const edgeData = await edgeRes.json().catch(() => null);
        return parseVerificationResponse(edgeData);
      }
    } catch (edgeErr) {
      console.warn('Supabase Edge Function verify-cashfree-order failed:', edgeErr);
    }

    return { isPaid: false, transactionId: null };
  };

  const openCashfreeCheckout = async (
    paymentSessionId: string,
    record?: SubmissionRecord,
    cashfreeOrderId?: string
  ) => {
    const CashfreeFactory = await ensureCashfreeSdkLoaded();
    const cashfree = CashfreeFactory({ mode: 'production' });

    const result = await cashfree.checkout({
      paymentSessionId,
      redirectTarget: '_modal',
    });

    // If Cashfree redirects for UPI/NetBanking, return_url will handle landing back on Step 2
    if (result?.redirect) {
      return { status: 'redirect' as const, result };
    }

    const cfOrderId = cashfreeOrderId || record?.submission_code || '';

    // Immediate post-checkout verification: if checkout resolves without error, mark Paid & open Step 2
    if (result && !result.error && record) {
      const paymentDetails = result.paymentDetails as Record<string, any> | undefined;
      const detectedTxId =
        paymentDetails?.paymentMessage ||
        paymentDetails?.cf_payment_id ||
        paymentDetails?.paymentId ||
        paymentDetails?.transactionId ||
        cfOrderId;

      const paidRecord = await markSubmissionAsPaid(
        record,
        cfOrderId,
        detectedTxId ? String(detectedTxId) : cfOrderId
      );

      setReceipt(paidRecord);
      setPendingSession(null);
      setFormError(null);
      setStatusMessage(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return { status: 'paid' as const, result };
    }

    // Backup server-side check in case user closed the modal right after completing UPI/QR payment
    if (record && cfOrderId) {
      const verification = await verifyCashfreeOrderStatus(cfOrderId);
      if (verification.isPaid) {
        const paidRecord = await markSubmissionAsPaid(
          record,
          cfOrderId,
          verification.transactionId || cfOrderId
        );
        setReceipt(paidRecord);
        setPendingSession(null);
        setFormError(null);
        setStatusMessage(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return { status: 'paid' as const, result };
      }
    }

    return { status: 'closed_or_error' as const, result };
  };

  const handleConfirmPaymentComplete = async () => {
    if (!pendingSession) return;
    setConfirmingPaid(true);
    setFormError(null);

    try {
      const finalRecord = await markSubmissionAsPaid(
        pendingSession.record,
        pendingSession.cashfreeOrderId
      );
      setReceipt(finalRecord);
      setPendingSession(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setFormError(
        err?.message || 'পেমেন্ট স্ট্যাটাস আপডেট করতে সমস্যা হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।'
      );
    } finally {
      setConfirmingPaid(false);
    }
  };

  const handleReopenCashfreeModal = async () => {
    if (!pendingSession) return;
    setFormError(null);
    setConfirmingPaid(true);
    try {
      const outcome = await openCashfreeCheckout(
        pendingSession.paymentSessionId,
        pendingSession.record,
        pendingSession.cashfreeOrderId
      );
      if (outcome.status === 'closed_or_error' && outcome.result?.error?.message) {
        setFormError(
          'পেমেন্ট পপ-আপ বন্ধ করা হয়েছে। যদি UPI QR দিয়ে পেমেন্ট ইতিমধ্যে সম্পন্ন হয়ে থাকে, তবে নিচের "পেমেন্ট সম্পন্ন হয়েছে? পাণ্ডুলিপি আপলোড করুন" বাটনে ক্লিক করুন।'
        );
      }
    } catch (err: any) {
      setFormError(
        err?.message || 'ক্যাশফ্রি পেমেন্ট পপ-আপ খুলতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
      );
    } finally {
      setConfirmingPaid(false);
    }
  };

  const handleRecoveryLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);
    const raw = recoveryQuery.trim();
    if (!raw) {
      setRecoveryError('অনুগ্রহ করে আপনার Submission ID (যেমন: HJB-ASP-XXXX) অথবা ১০ সংখ্যার WhatsApp নম্বর দিন।');
      return;
    }

    setRecoveryLoading(true);
    try {
      const cleanDigits = raw.replace(/\D/g, '');
      const isCodeLookup = /hjb/i.test(raw) || raw.includes('-');

      let matchedRecords: SubmissionRecord[] = [];
      if (isCodeLookup) {
        const { data, error } = await supabase
          .from('author_submissions')
          .select('*')
          .ilike('submission_code', raw.toUpperCase())
          .order('created_at', { ascending: false })
          .limit(5);
        if (error) throw error;
        matchedRecords = (data || []) as SubmissionRecord[];
      } else if (cleanDigits.length >= 10) {
        const tenDigitPhone = cleanDigits.slice(-10);
        const { data, error } = await supabase
          .from('author_submissions')
          .select('*')
          .eq('whatsapp', tenDigitPhone)
          .order('created_at', { ascending: false })
          .limit(10);
        if (error) throw error;
        matchedRecords = (data || []) as SubmissionRecord[];
      } else {
        const { data, error } = await supabase
          .from('author_submissions')
          .select('*')
          .ilike('submission_code', `%${raw.toUpperCase()}%`)
          .order('created_at', { ascending: false })
          .limit(5);
        if (error) throw error;
        matchedRecords = (data || []) as SubmissionRecord[];
      }

      if (matchedRecords.length === 0) {
        setRecoveryError(
          'এই Submission ID বা WhatsApp নম্বরে কোনো আবেদন পাওয়া যায়নি। দয়া করে সঠিক তথ্য দিয়ে আবার চেষ্টা করুন।'
        );
        return;
      }

      const paidRecords = matchedRecords.filter(
        (r) => (r.payment_status || '').trim().toLowerCase() === 'paid'
      );

      let targetRecord: SubmissionRecord | null = null;

      if (paidRecords.length > 0) {
        // Prioritize a Paid record whose manuscript file has not been uploaded yet
        targetRecord =
          paidRecords.find((r) => !r.file_url || !r.file_url.trim()) || paidRecords[0];
      } else {
        // Auto-verify Pending records with Cashfree before rejecting
        const pendingRecords = matchedRecords.filter(
          (r) => (r.payment_status || '').trim().toLowerCase() !== 'paid'
        );

        for (const pendingRec of pendingRecords.slice(0, 3)) {
          if (!pendingRec.submission_code) continue;
          const verification = await verifyCashfreeOrderStatus(pendingRec.submission_code);
          if (verification.isPaid) {
            targetRecord = await markSubmissionAsPaid(
              pendingRec,
              pendingRec.submission_code,
              verification.transactionId || pendingRec.submission_code
            );
            break;
          }
        }
      }

      if (!targetRecord) {
        setRecoveryError(
          'এই আবেদনটির পেমেন্ট এখনো পরিশোধিত (Paid) হিসেবে নথিভুক্ত হয়নি। পেমেন্ট সম্পন্ন করে আবার চেষ্টা করুন।'
        );
        return;
      }

      setReceipt(targetRecord);
      setPendingSession(null);
      setShowRecoveryBox(false);
      setRecoveryQuery('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setRecoveryError(
        err?.message || 'আবেদন খুঁজতে সমস্যা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
      );
    } finally {
      setRecoveryLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!termsAgreed) {
      setFormError('সাবমিট করার আগে অনুগ্রহ করে নিয়মাবলিতে সম্মতি দিন।');
      return;
    }

    if (!selectedModel) {
      setFormError('অনুগ্রহ করে একটি প্রকাশনা মডেল নির্বাচন করুন।');
      return;
    }

    if (selectedModel === 'Agrodut') {
      if (!Number.isFinite(parsedAgrodutPages) || parsedAgrodutPages < AGRODUT_MIN_PAGES) {
        setFormError(
          `অগ্রদূত মডেলের জন্য আনুমানিক পৃষ্ঠা সংখ্যা কমপক্ষে ${AGRODUT_MIN_PAGES} হতে হবে।`
        );
        return;
      }
    }

    if (selectedModel === 'Sohojatri') {
      if (sohojatriType === 'poem' && (!Number.isFinite(parsedPoemCount) || parsedPoemCount < 1)) {
        setFormError('অনুগ্রহ করে কমপক্ষে ১টি কবিতার সংখ্যা দিন।');
        return;
      }
      if (
        sohojatriType === 'prose' &&
        (!Number.isFinite(parsedProseSlots) || parsedProseSlots < 1)
      ) {
        setFormError('অনুগ্রহ করে কমপক্ষে ১টি গদ্য / প্রবন্ধ স্লটের সংখ্যা দিন।');
        return;
      }
    }

    if (calculatedAmount <= 0) {
      setFormError('সঠিক প্যাকেজ মূল্য নির্ধারণ করা যায়নি। অনুগ্রহ করে তথ্য যাচাই করুন।');
      return;
    }

    const cleanWhatsapp = whatsapp.replace(/\D/g, '');
    if (cleanWhatsapp.length !== 10) {
      setFormError('অনুগ্রহ করে সঠিক ১০ সংখ্যার হোয়াটসঅ্যাপ নম্বর দিন।');
      return;
    }

    if (!consentChecked) {
      setFormError('জমা দেওয়ার আগে শর্তাবলীর সম্মতি বক্সে টিক দিন।');
      return;
    }

    setSubmitting(true);
    setStatusMessage('আপনার আবেদন ডেটাবেসে নিবন্ধন হচ্ছে...');

    try {
      // 1. Generate unique Submission Code: HJB-ASP-XXXX
      const submissionCode = generateSubmissionCode();

      // 2. Insert record into Supabase 'author_submissions' table with payment_status: 'Pending'
      //    (Manuscript file will be uploaded in Step 2 after successful payment)
      const baseInsertPayload = {
        submission_code: submissionCode,
        author_name: authorName.trim(),
        whatsapp: cleanWhatsapp,
        email: email.trim(),
        manuscript_title: manuscriptTitle.trim(),
        genre,
        page_or_word_count: pageOrWordCount.trim() || null,
        payment_status: 'Pending',
        declaration_accepted: true,
        declaration_timestamp: new Date().toISOString(),
      };

      let insertPayload: Record<string, any> = {
        ...baseInsertPayload,
        publishing_model: selectedModel,
        amount: calculatedAmount,
        file_url: null,
      };

      let insertedRow: any = null;
      let insertErr: any = null;

      // Safe insert with graceful fallback if optional columns ('publishing_model', 'amount')
      // are missing or 'file_url' has a NOT NULL constraint in Supabase.
      for (let attempt = 0; attempt < 4; attempt++) {
        const res = await supabase
          .from('author_submissions')
          .insert(insertPayload)
          .select('*')
          .single();
        insertedRow = res.data;
        insertErr = res.error;
        if (!insertErr) break;

        const errMsg = (insertErr.message || '').toLowerCase();
        if (errMsg.includes('publishing_model') && 'publishing_model' in insertPayload) {
          const { publishing_model: _omitModel, ...rest } = insertPayload;
          void _omitModel;
          insertPayload = rest;
          continue;
        }
        if (errMsg.includes('amount') && 'amount' in insertPayload) {
          const { amount: _omitAmount, ...rest } = insertPayload;
          void _omitAmount;
          insertPayload = rest;
          continue;
        }
        if (errMsg.includes('file_url') && insertPayload.file_url === null) {
          insertPayload = { ...insertPayload, file_url: '' };
          continue;
        }
        break;
      }

      if (insertErr || !insertedRow) {
        throw new Error(
          insertErr?.message || 'আবেদন ডেটাবেসে সংরক্ষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
        );
      }

      const submissionRecord: SubmissionRecord = {
        ...(insertedRow as SubmissionRecord),
        publishing_model: (insertedRow as SubmissionRecord).publishing_model || selectedModel,
        amount:
          typeof (insertedRow as SubmissionRecord).amount === 'number' &&
          (insertedRow as SubmissionRecord).amount! > 0
            ? (insertedRow as SubmissionRecord).amount
            : calculatedAmount,
      };

      // 3. Create Cashfree v3 payment session for the dynamic calculated amount
      setStatusMessage(
        `${formatINR(calculatedAmount)} পেমেন্টের জন্য ক্যাশফ্রি পেমেন্ট সেশন তৈরি হচ্ছে...`
      );
      const returnUrl = `${window.location.origin}/author-support?submission_code=${submissionCode}`;
      const cfPayload = {
        order_id: submissionCode,
        order_amount: calculatedAmount,
        customer_name: authorName.trim(),
        customer_phone: cleanWhatsapp,
        customer_email: email.trim(),
        return_url: returnUrl,
      };

      let resData: any = null;
      try {
        const res = await fetch('/api/create-cashfree-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cfPayload),
        });
        resData = await res.json();
      } catch (proxyErr) {
        console.warn('Proxy call failed, trying Supabase Edge Function directly:', proxyErr);
      }

      if (!resData?.payment_session_id) {
        try {
          const edgeRes = await fetch(`${SUPABASE_URL}/functions/v1/create-cashfree-order`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              apikey: SUPABASE_ANON_KEY,
              Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            },
            body: JSON.stringify(cfPayload),
          });
          const edgeJson = await edgeRes.json().catch(() => null);
          if (edgeJson?.payment_session_id) {
            resData = edgeJson;
          }
        } catch (edgeErr) {
          console.warn('Direct edge call failed:', edgeErr);
        }
      }

      if (!resData?.payment_session_id) {
        throw new Error(
          resData?.error ||
            'ক্যাশফ্রি পেমেন্ট সেশন তৈরি করা যায়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
        );
      }

      const cfOrderId = String(resData.order_id || submissionCode);

      // Save pending session right before opening modal so fallback controls are always ready
      setPendingSession({
        record: submissionRecord,
        paymentSessionId: resData.payment_session_id,
        cashfreeOrderId: cfOrderId,
      });

      // 4. Open Cashfree v3 Checkout inside a same-page modal and await completion
      setStatusMessage('ক্যাশফ্রি পেমেন্ট পপ-আপ খোলা হচ্ছে...');
      const outcome = await openCashfreeCheckout(
        resData.payment_session_id,
        submissionRecord,
        cfOrderId
      );

      setStatusMessage(null);
      if (outcome.status === 'closed_or_error') {
        if (outcome.result?.error?.message) {
          setFormError(
            'পেমেন্ট পপ-আপ বন্ধ করা হয়েছে। যদি UPI QR দিয়ে পেমেন্ট সম্পন্ন হয়ে থাকে, তবে উপরের "পেমেন্ট সম্পন্ন হয়েছে? পাণ্ডুলিপি আপলোড করুন" বাটনে ক্লিক করুন।'
          );
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err: any) {
      console.error('Author submission error:', err);
      setFormError(
        err?.message || 'আবেদন প্রক্রিয়াকরণে ত্রুটি দেখা দিয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
      );
      setStatusMessage(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectModelAndScroll = (modelValue: string) => {
    setSelectedModel(modelValue);
    if (formError) setFormError(null);
    const formEl = document.getElementById('submission-form-section');
    if (formEl) {
      formEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6F0] text-[#2B1512]">
      <Navbar
        cartCount={cartCount}
        onOpenCart={() => {
          window.location.href = '/';
        }}
        activePath="/author-support"
      />

      {/* 1. HERO BANNER — Deep Maroon & Antique Gold Literary Canvas */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#4A0E0E] via-[#3B0A0A] to-[#2B0808] text-[#FAF6F0] border-b border-[#D4A34D]/35">
        {/* Subtle literary vignette & gold ambient glow */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(ellipse at 50% 35%, rgba(212, 163, 77, 0.16), transparent 62%), radial-gradient(circle at 12% 20%, rgba(120, 28, 28, 0.45), transparent 45%), radial-gradient(circle at 88% 80%, rgba(20, 3, 3, 0.65), transparent 52%)',
          }}
        />
        {/* Subtle decorative corner book & quill motifs matching reference */}
        <BookOpen
          aria-hidden="true"
          className="hidden md:block absolute left-8 lg:left-16 top-12 w-20 h-20 text-[#D4A34D]/20 -rotate-12 pointer-events-none"
          strokeWidth={1.1}
        />
        <Feather
          aria-hidden="true"
          className="hidden md:block absolute right-8 lg:right-16 top-10 w-20 h-20 text-[#D4A34D]/25 rotate-12 pointer-events-none"
          strokeWidth={1.1}
        />
        <BookOpen
          aria-hidden="true"
          className="hidden lg:block absolute right-24 bottom-16 w-14 h-14 text-[#D4A34D]/15 rotate-[14deg] pointer-events-none"
          strokeWidth={1.1}
        />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-20 sm:pt-8 sm:pb-24">
          {/* Quiet back link inside hero top edge */}
          <div className="flex items-center justify-between gap-4 mb-8 sm:mb-10">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#F1DEC0]/85 hover:text-[#E5B85B] transition-colors"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>হোমপেজে ফিরে যান</span>
            </Link>
            <span className="text-xs text-[#E5B85B]/80 hidden sm:inline tracking-wide">
              hijibiji.ai.studio · ২০২৭ সংস্করণ
            </span>
          </div>

          <div className="max-w-3xl mx-auto text-center space-y-4 sm:space-y-5">
            {/* Subtle brand line + antique gold hairline ornament */}
            <div className="space-y-2.5">
              <p className="text-xs sm:text-sm font-semibold text-[#F1DEC0] tracking-[0.08em]">
                হিজিবিজি পাবলিশার <span className="text-[#D4A34D] mx-1.5">|</span> HIJIBIJI PUBLISHER
              </p>
              <div className="flex items-center justify-center gap-3" aria-hidden="true">
                <span className="h-px w-12 sm:w-20 bg-gradient-to-r from-transparent to-[#D4A34D]/80" />
                <span className="w-1.5 h-1.5 rotate-45 bg-[#D4A34D]" />
                <span className="h-px w-12 sm:w-20 bg-gradient-to-l from-transparent to-[#D4A34D]/80" />
              </div>
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold font-serif-bn text-[#E5B85B] leading-[1.22] tracking-[0.01em] [text-wrap:balance] drop-shadow-[0_2px_10px_rgba(0,0,0,0.35)]">
              আপনার পাণ্ডুলিপি কি ড্রয়ারে জমা পড়ে আছে?
            </h1>

            <p className="text-base sm:text-lg md:text-xl text-[#FAF6F0]/95 font-medium leading-relaxed max-w-2xl mx-auto">
              সাহিত্য ও সাহিত্যিকদের জন্য ২০২৭-এর সম্পূর্ণ নতুন তিনটি পথ...
            </p>
          </div>
        </div>
      </section>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 sm:pb-20 flex-1 w-full">
        {/* 2. COMMON FEATURES BAR (Overlapping bottom of Hero) */}
        <section
          aria-label="সব মডেলে কমন সুবিধা"
          className="relative z-20 -mt-12 sm:-mt-14 mb-12 sm:mb-16"
        >
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#D8C3A5] shadow-[0_14px_36px_rgba(43,8,8,0.10)] p-5 sm:p-6">
            <p className="text-center text-xs sm:text-sm font-bold text-[#5A1313] mb-4 tracking-wide">
              সব মডেলে কমন সুবিধা:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-0 lg:divide-x lg:divide-[#E5D5BC]">
              {COMMON_FEATURES.map((feat) => {
                const IconComp = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="flex items-start gap-3 px-2 sm:px-4 py-1"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#FAF0DC] border border-[#DFC7A0] text-[#5A1313] flex items-center justify-center shrink-0 mt-0.5">
                      <IconComp className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm font-bold font-serif-bn text-[#3D1212] leading-snug">
                        {feat.title}
                      </h2>
                      <p className="text-xs text-[#6B503B] leading-relaxed mt-0.5">
                        {feat.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* STEP 2: POST-PAYMENT UPLOAD SCREEN OR FINAL CONFIRMATION RECEIPT */}
        {receipt ? (
          !receipt.file_url || !receipt.file_url.trim() ? (
            /* STEP 2A: THANK YOU & POST-PAYMENT MANUSCRIPT UPLOAD SCREEN */
            <section className="max-w-2xl mx-auto bg-[#FFFDF9] rounded-2xl border border-[#D8C3A5] shadow-[0_14px_40px_rgba(43,8,8,0.10)] overflow-hidden">
              <div className="bg-gradient-to-r from-[#4A0E0E] to-[#340A0A] px-6 py-7 text-center text-[#FAF6F0] space-y-2 border-b border-[#D4A34D]/40">
                <div className="w-16 h-16 rounded-full bg-white/10 border border-[#E5B85B]/70 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-9 h-9 text-[#E5B85B]" />
                </div>
                <p className="text-xs font-bold tracking-wider text-[#E5B85B]">
                  ধাপ ২ / ২ · পাণ্ডুলিপি আপলোড
                </p>
                <h2 className="text-2xl font-bold font-serif-bn">
                  পেমেন্ট সফল হয়েছে! এবার আপনার পাণ্ডুলিপি আপলোড করুন
                </h2>
                <p className="text-xs sm:text-sm text-[#F1DEC0]/90">
                  {(() => {
                    const paidAmt = getRecordAmount(receipt);
                    return paidAmt
                      ? `আপনার ${formatINR(paidAmt)} পেমেন্ট গৃহীত হয়েছে। নিচে আপনার পাণ্ডুলিপির MS Word বা PDF ফাইল (.doc / .docx / .pdf) আপলোড করে আবেদন সম্পূর্ণ করুন।`
                      : 'আপনার পেমেন্ট গৃহীত হয়েছে। নিচে আপনার পাণ্ডুলিপির MS Word বা PDF ফাইল (.doc / .docx / .pdf) আপলোড করে আবেদন সম্পূর্ণ করুন।';
                  })()}
                </p>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                {/* Primary IDs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#FAF3E6] border border-[#D8C3A5] p-4">
                    <p className="text-xs font-semibold text-[#5A1313]">Submission ID</p>
                    <p className="text-lg font-bold font-mono text-[#2B0808] mt-1 tabular-nums">
                      {receipt.submission_code}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FAF3E6] border border-[#D8C3A5] p-4">
                    <p className="text-xs font-semibold text-[#7A5423]">Transaction ID</p>
                    <p className="text-sm sm:text-base font-bold font-mono text-[#2B1512] mt-1 break-all tabular-nums">
                      {receipt.transaction_id || 'VERIFIED'}
                    </p>
                  </div>
                </div>

                {/* Details summary */}
                <div className="rounded-xl border border-[#E5D5BC] divide-y divide-[#EFE3D0] text-sm bg-white">
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-[#6B503B]">লেখকের নাম</span>
                    <span className="font-semibold text-[#2B1512] text-right">
                      {receipt.author_name}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-[#6B503B]">পাণ্ডুলিপির শিরোনাম</span>
                    <span className="font-semibold font-serif-bn text-[#2B1512] text-right">
                      {receipt.manuscript_title}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-[#6B503B]">বিভাগ</span>
                    <span className="font-semibold text-[#2B1512] text-right">
                      {receipt.genre}
                    </span>
                  </div>
                  {receipt.publishing_model && (
                    <div className="px-4 py-3 flex justify-between gap-4">
                      <span className="text-[#6B503B]">প্রকাশনা মডেল</span>
                      <span className="font-semibold text-[#5A1313] text-right">
                        {PUBLISHING_MODELS.find((m) => m.value === receipt.publishing_model)
                          ?.shortLabel || receipt.publishing_model}
                      </span>
                    </div>
                  )}
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-[#6B503B]">পেমেন্ট স্ট্যাটাস</span>
                    <span className="font-bold text-emerald-800 tabular-nums">
                      {(() => {
                        const paidAmt = getRecordAmount(receipt);
                        return paidAmt ? `${formatINR(paidAmt)} (Paid)` : 'Paid';
                      })()}
                    </span>
                  </div>
                </div>

                {/* Post-payment .doc / .docx / .pdf File Upload Form */}
                <form onSubmit={handleManuscriptUpload} className="space-y-4">
                  <div className="space-y-2">
                    <label className="block text-xs sm:text-sm font-semibold text-[#3D1212]">
                      পাণ্ডুলিপি ফাইল আপলোড করুন (MS Word বা PDF ফাইল (.doc / .docx / .pdf), সর্বোচ্চ 10MB) *
                    </label>

                    <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#BFA482] bg-[#FAF3E6]/70 hover:bg-[#FAF3E6] px-5 py-7 text-center cursor-pointer transition">
                      <div className="w-12 h-12 rounded-xl bg-white border border-[#D8C3A5] text-[#5A1313] flex items-center justify-center shadow-2xs">
                        {manuscriptFile ? (
                          <FileText className="w-6 h-6 text-[#5A1313]" />
                        ) : (
                          <UploadCloud className="w-6 h-6 text-[#5A1313]" />
                        )}
                      </div>
                      {manuscriptFile ? (
                        <div className="space-y-0.5">
                          <p className="text-sm font-bold text-[#3D1212] break-all">
                            {manuscriptFile.name}
                          </p>
                          <p className="text-xs text-[#6B503B] tabular-nums">
                            {(manuscriptFile.size / (1024 * 1024)).toFixed(2)} MB · পরিবর্তন করতে ক্লিক করুন
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-0.5">
                          <p className="text-sm font-semibold text-[#3D1212]">
                            ডিভাইস থেকে আপনার পাণ্ডুলিপির MS Word বা PDF ফাইল (.doc / .docx / .pdf) নির্বাচন করুন
                          </p>
                          <p className="text-xs text-[#6B503B]">
                            সর্বোচ্চ ফাইল সাইজ: 10MB · গ্রহণযোগ্য ফরম্যাট: .doc, .docx, .pdf
                          </p>
                        </div>
                      )}
                      <input
                        type="file"
                        accept=".doc,.docx,.pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf"
                        onChange={handleFileChange}
                        disabled={uploadingManuscript}
                        className="sr-only"
                      />
                    </label>

                    {fileError && (
                      <p className="text-xs font-medium text-red-700 flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{fileError}</span>
                      </p>
                    )}

                    {uploadError && (
                      <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-700 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{uploadError}</span>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={!manuscriptFile || uploadingManuscript}
                    className="w-full py-3.5 px-6 rounded-xl bg-[#5A1313] hover:bg-[#420C0C] text-[#FAF6F0] font-bold text-sm sm:text-base transition shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed min-h-[48px]"
                  >
                    <UploadCloud className="w-4 h-4 text-[#E5B85B] shrink-0" />
                    <span>
                      {uploadingManuscript
                        ? 'পাণ্ডুলিপি আপলোড হচ্ছে...'
                        : 'পাণ্ডুলিপি আপলোড করুন ও চূড়ান্ত জমা দিন'}
                    </span>
                  </button>
                </form>
              </div>
            </section>
          ) : (
            /* STEP 2B: FINAL CONFIRMATION RECEIPT SCREEN (Shown after manuscript upload completes) */
            <section className="max-w-2xl mx-auto bg-[#FFFDF9] rounded-2xl border border-[#D8C3A5] shadow-[0_14px_40px_rgba(43,8,8,0.10)] overflow-hidden">
              <div className="bg-gradient-to-r from-[#4A0E0E] to-[#340A0A] px-6 py-7 text-center text-[#FAF6F0] space-y-2 border-b border-[#D4A34D]/40">
                <div className="w-16 h-16 rounded-full bg-white/10 border border-[#E5B85B]/70 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-9 h-9 text-[#E5B85B]" />
                </div>
                <h2 className="text-2xl font-bold font-serif-bn">
                  আপনার পাণ্ডুলিপি সফলভাবে জমা হয়েছে!
                </h2>
                <p className="text-xs sm:text-sm text-[#F1DEC0]/90">
                  হিজিবিজি পাবলিশার Author Launch &amp; Support Program — অফিসিয়াল কনফার্মেশন রসিদ
                </p>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                {/* Primary IDs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#FAF3E6] border border-[#D8C3A5] p-4">
                    <p className="text-xs font-semibold text-[#5A1313]">Submission ID</p>
                    <p className="text-lg font-bold font-mono text-[#2B0808] mt-1 tabular-nums">
                      {receipt.submission_code}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FAF3E6] border border-[#D8C3A5] p-4">
                    <p className="text-xs font-semibold text-[#7A5423]">Transaction ID</p>
                    <p className="text-sm sm:text-base font-bold font-mono text-[#2B1512] mt-1 break-all tabular-nums">
                      {receipt.transaction_id || 'VERIFIED'}
                    </p>
                  </div>
                </div>

                {/* Details summary */}
                <div className="rounded-xl border border-[#E5D5BC] divide-y divide-[#EFE3D0] text-sm bg-white">
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-[#6B503B]">লেখকের নাম</span>
                    <span className="font-semibold text-[#2B1512] text-right">
                      {receipt.author_name}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-[#6B503B]">পাণ্ডুলিপির শিরোনাম</span>
                    <span className="font-semibold font-serif-bn text-[#2B1512] text-right">
                      {receipt.manuscript_title}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-[#6B503B]">বিভাগ</span>
                    <span className="font-semibold text-[#2B1512] text-right">
                      {receipt.genre}
                    </span>
                  </div>
                  {receipt.publishing_model && (
                    <div className="px-4 py-3 flex justify-between gap-4">
                      <span className="text-[#6B503B]">প্রকাশনা মডেল</span>
                      <span className="font-semibold text-[#5A1313] text-right">
                        {PUBLISHING_MODELS.find((m) => m.value === receipt.publishing_model)
                          ?.shortLabel || receipt.publishing_model}
                      </span>
                    </div>
                  )}
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-[#6B503B]">আপলোডকৃত ফাইল</span>
                    <span className="font-semibold text-emerald-800 text-right inline-flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      <span className="break-all">
                        {uploadedFileName || 'পাণ্ডুলিপি ফাইল সংযুক্ত (.doc / .docx / .pdf)'}
                      </span>
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-[#6B503B]">পরিশোধিত প্যাকেজ / মূল্যায়ন ফি</span>
                    <span className="font-bold text-emerald-800 tabular-nums">
                      {(() => {
                        const paidAmt = getRecordAmount(receipt);
                        return paidAmt ? `${formatINR(paidAmt)} (Paid)` : 'Paid';
                      })()}
                    </span>
                  </div>
                </div>

                {/* Originality & Copyright Declaration Confirmation Note */}
                <div className="rounded-xl bg-emerald-50/90 border border-emerald-200 px-4 py-3.5 flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>মৌলিকত্ব ও কপিরাইট ঘোষণাপত্র গৃহীত হয়েছে</span>
                </div>

                {/* 90-Day Promotion & Refund Guarantee Box */}
                <div className="rounded-xl bg-[#FAF3E6] border border-[#D8C3A5] p-4 sm:p-5 flex items-start gap-3">
                  <CalendarClock className="w-5 h-5 text-[#5A1313] shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs sm:text-sm text-[#4B3626] leading-relaxed">
                    <p className="font-bold text-[#3D1212]">
                      ৯০ দিনের অনলাইন প্রমোশন শুরু ও ১০০% রিফান্ড গ্যারান্টি
                    </p>
                    <p>
                      {(() => {
                        const paidAmt = getRecordAmount(receipt);
                        return paidAmt
                          ? `আপনার পাণ্ডুলিপি আমাদের সম্পাদকমণ্ডলীর কাছে পৌঁছে গেছে। মূল্যায়নের পর কোনো কারণে যদি ৯০ দিনের মধ্যে আপনার বইয়ের কাজ/প্রমোশন শুরু করা না হয়, তবে নির্বাচিত মডেলের শর্তাবলি অনুযায়ী আপনার পরিশোধিত ${formatINR(paidAmt)} সম্পূর্ণ ফেরত বা অ্যাডজাস্ট করা হবে।`
                          : 'আপনার পাণ্ডুলিপি আমাদের সম্পাদকমণ্ডলীর কাছে পৌঁছে গেছে। মূল্যায়নের পর কোনো কারণে যদি ৯০ দিনের মধ্যে আপনার বইয়ের কাজ/প্রমোশন শুরু করা না হয়, তবে নির্বাচিত মডেলের শর্তাবলি অনুযায়ী আপনার পরিশোধিত ফি সম্পূর্ণ ফেরত বা অ্যাডজাস্ট করা হবে।';
                      })()}
                    </p>
                  </div>
                </div>

                {/* Receipt Actions */}
                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex-1 py-3 px-4 rounded-xl bg-[#2B1512] hover:bg-[#1E0E0C] text-[#FAF6F0] font-semibold text-sm transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>রসিদ প্রিন্ট / সেভ করুন</span>
                  </button>
                  <Link
                    href="/"
                    className="flex-1 py-3 px-4 rounded-xl bg-[#5A1313] hover:bg-[#420C0C] text-[#FAF6F0] font-semibold text-sm transition flex items-center justify-center gap-2"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>হোমপেজে ফিরে যান</span>
                  </Link>
                </div>
              </div>
            </section>
          )
        ) : (
          <div className="space-y-14 sm:space-y-16">
            {/* 3. THREE PUBLICATION MODEL CARDS (Stamp Emblem Grid) */}
            <section id="publication-models" className="space-y-8">
              <div className="text-center max-w-2xl mx-auto space-y-2.5">
                <p className="text-xs sm:text-sm font-semibold text-[#7A5423] tracking-wide">
                  ২০২৭ প্রকাশনা মডেলসমূহ
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold font-serif-bn text-[#4A0E0E] [text-wrap:balance]">
                  আপনার লেখার উপযোগী পথটি বেছে নিন
                </h2>
                <p className="text-sm sm:text-base text-[#5C4433] leading-relaxed">
                  ৩টি অভিনব প্রকাশনা মডেল। যেকোনো বাজেটে, যেকোনো গতিতে। সহজ প্রকাশ, ন্যায্য রয়্যালটি ও লেখকের পূর্ণ সম্মান।
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-7 items-stretch">
                {PUBLISHING_MODELS.map((model) => {
                  const isSelected = selectedModel === model.value;
                  return (
                    <article
                      key={model.value}
                      className={`group flex flex-col justify-between bg-[#FFFDF9] rounded-2xl border p-6 transition-all duration-200 ${
                        isSelected
                          ? 'border-[#5A1313] ring-2 ring-[#D4A34D]/60 shadow-[0_14px_34px_rgba(74,14,14,0.14)]'
                          : 'border-[#D8C3A5] shadow-[0_8px_26px_rgba(43,8,8,0.06)] hover:border-[#B8925A] hover:shadow-[0_14px_34px_rgba(74,14,14,0.10)]'
                      }`}
                    >
                      <div className="space-y-5">
                        {/* Vintage Stamp Illustration Slot */}
                        <div className="mx-auto w-full max-w-[240px] rounded-xl bg-[#F4EAD8] p-2.5 border border-dashed border-[#BFA482] shadow-inner">
                          <div className="relative aspect-[431/398] w-full overflow-hidden rounded-lg bg-[#F7F0E2] border border-[#C7B08E]">
                            <Image
                              src={model.stampImage}
                              alt={model.stampAlt}
                              fill
                              sizes="(max-width: 768px) 260px, 240px"
                              className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        </div>

                        {/* Bengali Title & Tagline */}
                        <div className="text-center space-y-1">
                          <h3 className="text-2xl font-bold font-serif-bn text-[#4A0E0E]">
                            {model.shortLabel}{' '}
                            <span className="text-sm font-sans font-semibold text-[#7A5423]">
                              ({model.englishLabel})
                            </span>
                          </h3>
                          <p className="text-sm font-medium text-[#6B4A21]">
                            {model.tagline}
                          </p>
                        </div>

                        {/* Hairline Antique Gold Divider */}
                        <div className="flex items-center justify-center gap-2.5" aria-hidden="true">
                          <span className="h-px flex-1 bg-[#E5D5BC]" />
                          <span className="w-1.5 h-1.5 rotate-45 bg-[#D4A34D]" />
                          <span className="h-px flex-1 bg-[#E5D5BC]" />
                        </div>

                        {/* Concise Bullet Details */}
                        <ul className="space-y-2.5 text-sm text-[#3E271E]">
                          {model.bullets.map((item) => (
                            <li key={item} className="flex items-start gap-2.5 leading-snug">
                              <CheckCircle2 className="w-4 h-4 text-[#8C6126] shrink-0 mt-0.5" />
                              <span className="tabular-nums">{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Maroon CTA Button — selects model & smoothly scrolls to form */}
                      <div className="pt-6 mt-auto">
                        <button
                          type="button"
                          onClick={() => handleSelectModelAndScroll(model.value)}
                          className={`w-full py-3 px-5 rounded-xl font-bold text-sm transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer min-h-[46px] ${
                            isSelected
                              ? 'bg-[#3A0A0A] text-[#E5B85B] border border-[#D4A34D]/60 shadow-md'
                              : 'bg-[#5A1313] hover:bg-[#420C0C] text-[#FAF6F0] shadow-xs'
                          }`}
                        >
                          <span>
                            {isSelected ? 'নির্বাচিত — ফর্মে যান' : 'পাণ্ডুলিপি জমা দিন'}
                          </span>
                          <ArrowDown className="w-4 h-4 shrink-0 text-[#E5B85B]" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* PENDING CASHFREE SESSION VERIFICATION BANNER */}
            {pendingSession && (
              <section className="max-w-3xl mx-auto bg-[#FFFDF9] rounded-2xl border-2 border-[#5A1313] shadow-[0_14px_38px_rgba(74,14,14,0.14)] p-6 sm:p-8 space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[#7A5423] tracking-wide tabular-nums">
                      {(() => {
                        const pendingAmt = getRecordAmount(pendingSession.record);
                        return pendingAmt
                          ? `পেমেন্ট সেশন তৈরি হয়েছে (${formatINR(pendingAmt)})`
                          : 'পেমেন্ট সেশন তৈরি হয়েছে';
                      })()}
                    </p>
                    <h3 className="text-xl font-bold font-serif-bn text-[#3D1212]">
                      Submission ID:{' '}
                      <span className="font-mono text-[#5A1313] tabular-nums">
                        {pendingSession.record.submission_code}
                      </span>
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5C4433] leading-relaxed">
                      আপনার আবেদন <strong>&ldquo;{pendingSession.record.manuscript_title}&rdquo;</strong> নিবন্ধিত হয়েছে (Status: Pending)। ক্যাশফ্রি পেমেন্ট সম্পন্ন হলে পাণ্ডুলিপি আপলোড স্ক্রিন স্বয়ংক্রিয়ভাবে খুলে যাবে। যদি UPI QR দিয়ে পেমেন্ট করার পর পপ-আপ বন্ধ হয়ে গিয়ে থাকে, তবে নিচের বাটনে ক্লিক করুন।
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingSession(null)}
                    aria-label="বন্ধ করুন"
                    className="p-1.5 rounded-lg text-[#8C705B] hover:text-[#3D1212] hover:bg-[#F4EAD8] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {formError && (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-700 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={confirmingPaid}
                    onClick={handleReopenCashfreeModal}
                    className="py-3 px-4 rounded-xl border border-[#BFA482] bg-[#FAF3E6] hover:bg-[#F1E4CD] text-[#3D1212] font-semibold text-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>ক্যাশফ্রি পেমেন্ট পপ-আপ পুনরায় খুলুন</span>
                  </button>
                  <button
                    type="button"
                    disabled={confirmingPaid}
                    onClick={handleConfirmPaymentComplete}
                    className="py-3 px-4 rounded-xl bg-[#5A1313] hover:bg-[#420C0C] text-[#FAF6F0] font-bold text-sm transition shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#E5B85B]" />
                    <span>
                      {confirmingPaid
                        ? 'যাচাই হচ্ছে...'
                        : 'পেমেন্ট সম্পন্ন হয়েছে? পাণ্ডুলিপি আপলোড করুন'}
                    </span>
                  </button>
                </div>
              </section>
            )}

            {/* 4. MANUSCRIPT SUBMISSION FORM SECTION */}
            <section
              id="submission-form-section"
              className="max-w-3xl mx-auto scroll-mt-24 bg-[#FFFDF9] rounded-2xl border border-[#D8C3A5] shadow-[0_14px_40px_rgba(43,8,8,0.09)] overflow-hidden"
            >
              <div className="px-6 py-6 sm:px-8 sm:py-7 border-b border-[#D4A34D]/35 bg-gradient-to-r from-[#4A0E0E] via-[#3F0B0B] to-[#320808] text-[#FAF6F0]">
                <p className="text-xs font-semibold text-[#E5B85B] tracking-wide mb-1 tabular-nums">
                  {formattedAmount
                    ? `ধাপ ১ / ২ · লেখক ও পাণ্ডুলিপির তথ্য এবং ${formattedAmount} পেমেন্ট`
                    : 'ধাপ ১ / ২ · লেখক ও পাণ্ডুলিপির তথ্য এবং প্রযোজ্য ফি'}
                </p>
                <h2 className="text-xl sm:text-2xl font-bold font-serif-bn">
                  পাণ্ডুলিপি জমা দেওয়ার আবেদন ফর্ম
                </h2>
                <p className="text-xs sm:text-sm text-[#F1DEC0]/90 mt-1.5 leading-relaxed">
                  প্রথমে আপনার পছন্দের প্রকাশনা মডেল ও তথ্য দিয়ে প্রযোজ্য ফি পরিশোধ করুন; সফল পেমেন্টের পরপরই পরবর্তী ধাপে আপনার MS Word বা PDF ফাইল (.doc / .docx / .pdf) আপলোড করতে পারবেন।
                </p>
              </div>

              <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
                {formError && !pendingSession && (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-xs sm:text-sm text-red-700 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                {statusMessage && (
                  <div className="rounded-xl bg-[#FAF3E6] border border-[#D8C3A5] p-4 text-xs sm:text-sm text-[#3D1212] flex items-center gap-3">
                    <div className="w-4 h-4 border-2 border-[#5A1313] border-t-transparent rounded-full animate-spin shrink-0" />
                    <span className="font-medium">{statusMessage}</span>
                  </div>
                )}

                {/* Mandatory Terms & Agreement Consent Checkbox (Top of Form) */}
                <div className="rounded-xl bg-[#FBF3E4] border border-[#D8C3A5] p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <input
                      id="terms-agreement-checkbox"
                      type="checkbox"
                      required
                      checked={termsAgreed}
                      onChange={(e) => {
                        setTermsAgreed(e.target.checked);
                        if (formError) setFormError(null);
                      }}
                      className="mt-1 w-4 h-4 rounded border-[#A68A64] text-[#5A1313] accent-[#5A1313] focus:ring-[#5A1313] cursor-pointer shrink-0"
                    />
                    <label
                      htmlFor="terms-agreement-checkbox"
                      className="text-xs sm:text-sm font-medium text-[#3D2618] leading-relaxed cursor-pointer"
                    >
                      আমি পাণ্ডুলিপি সাবমিট করার আগে{' '}
                      <a
                        href="https://docs.google.com/document/d/1b2XX5VSM4ZBB4xq1ULnmyqhZZiEfM43y1GwbLRWdTMY/edit?usp=sharing"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="underline font-bold text-[#5A1313] hover:text-[#3A0A0A] transition"
                      >
                        নিয়মাবলি ও শর্তাবলি (Terms &amp; Guidelines)
                      </a>{' '}
                      ভালোভাবে পড়েছি এবং বুঝেছি। আমার কোনো প্রশ্ন থাকলে নিচের WhatsApp বাটনে ক্লিক করে FAQ গ্রুপে জেনে নেবো।
                    </label>
                  </div>
                </div>

                {/* Publishing Model Dropdown (Synced with Cards Above) */}
                <div className="space-y-2.5">
                  <div>
                    <label
                      htmlFor="publishing-model-select"
                      className="block text-xs sm:text-sm font-semibold text-[#3D1212] mb-1.5"
                    >
                      প্রকাশনা মডেল নির্বাচন করুন *
                    </label>
                    <div className="relative">
                      <BookOpenCheck className="w-4 h-4 text-[#5A1313] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        id="publishing-model-select"
                        required
                        value={selectedModel}
                        onChange={(e) => {
                          setSelectedModel(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        className="w-full border border-[#D4C0A1] rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-[#5A1313] focus:ring-2 focus:ring-[#D4A34D]/25 bg-white text-[#2B1512] cursor-pointer"
                      >
                        <option value="">-- একটি মডেল বেছে নিন --</option>
                        {PUBLISHING_MODELS.map((model) => (
                          <option key={model.value} value={model.value}>
                            {model.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {selectedModel && (() => {
                    const activeModel = PUBLISHING_MODELS.find((m) => m.value === selectedModel);
                    if (!activeModel) return null;
                    return (
                      <div className="rounded-xl bg-[#FAF3E6] border border-[#D8C3A5] px-3.5 py-2.5 text-xs sm:text-sm text-[#3D1212] leading-relaxed">
                        <span className="font-bold text-[#5A1313]">{activeModel.shortLabel}:</span>{' '}
                        {activeModel.description}
                      </div>
                    );
                  })()}

                  {/* Dynamic Model-Based Pricing Controls */}
                  {selectedModel === 'Ankur' && (
                    <div className="rounded-xl bg-white border border-[#D4A34D]/60 px-4 py-3 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
                      <div className="text-xs sm:text-sm text-[#3D1212]">
                        <span className="font-bold text-[#5A1313]">অনবোর্ডিং ও মূল্যায়ন ফি</span>
                        <p className="text-[11px] sm:text-xs text-[#6B503B] mt-0.5">
                          এককালীন নির্ধারিত ফি (অঙ্কুর মডেল)
                        </p>
                      </div>
                      <div className="rounded-lg bg-[#FAF3E6] border border-[#D8C3A5] px-3.5 py-1.5 text-sm sm:text-base font-bold text-[#5A1313] tabular-nums">
                        {formatINR(ANKUR_FEE)}
                      </div>
                    </div>
                  )}

                  {selectedModel === 'Agrodut' && (
                    <div className="rounded-xl bg-white border border-[#D4A34D]/60 p-4 space-y-3 shadow-2xs">
                      <div>
                        <label
                          htmlFor="agrodut-page-count"
                          className="block text-xs sm:text-sm font-semibold text-[#3D1212] mb-1.5"
                        >
                          আনুমানিক পৃষ্ঠা সংখ্যা (Estimated Page Count) *
                        </label>
                        <input
                          id="agrodut-page-count"
                          required
                          type="number"
                          inputMode="numeric"
                          min={AGRODUT_MIN_PAGES}
                          step={1}
                          value={agrodutPages}
                          onChange={(e) => {
                            setAgrodutPages(e.target.value);
                            if (formError) setFormError(null);
                          }}
                          placeholder="যেমন: 64"
                          className="w-full border border-[#D4C0A1] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#5A1313] focus:ring-2 focus:ring-[#D4A34D]/25 bg-white text-[#2B1512] tabular-nums"
                        />
                        {agrodutPages !== '' && validAgrodutPages === 0 ? (
                          <p className="text-xs font-medium text-red-700 mt-1.5 flex items-center gap-1.5">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>ন্যূনতম {AGRODUT_MIN_PAGES} পৃষ্ঠা দিতে হবে।</span>
                          </p>
                        ) : (
                          <p className="text-[11px] sm:text-xs text-[#6B503B] mt-1">
                            ন্যূনতম {AGRODUT_MIN_PAGES} পৃষ্ঠা · প্রতি পাতা ₹৫০ (কভার, প্রুফ, DTP ও ISBN সহ)
                          </p>
                        )}
                      </div>

                      <div className="rounded-lg bg-[#FAF3E6] border border-[#D8C3A5] px-3.5 py-2.5 text-xs sm:text-sm font-bold text-[#5A1313] flex items-center justify-between gap-2 flex-wrap tabular-nums">
                        <span>
                          মোট প্যাকেজ মূল্য:{' '}
                          {validAgrodutPages > 0 ? formatINR(calculatedAmount) : '₹0'}{' '}
                          <span className="font-semibold text-[#6B503B]">
                            (প্রতি পাতা ₹৫০ হিসেবে)
                          </span>
                        </span>
                      </div>
                    </div>
                  )}

                  {selectedModel === 'Sohojatri' && (
                    <div className="rounded-xl bg-white border border-[#D4A34D]/60 p-4 space-y-3.5 shadow-2xs">
                      <div className="space-y-2">
                        <p className="text-xs sm:text-sm font-semibold text-[#3D1212]">
                          লেখার ধরন নির্বাচন করুন *
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <label
                            className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm cursor-pointer transition ${
                              sohojatriType === 'poem'
                                ? 'border-[#5A1313] bg-[#FAF3E6] text-[#3D1212] font-semibold'
                                : 'border-[#D4C0A1] bg-white text-[#5C4433] hover:bg-[#FAF6F0]'
                            }`}
                          >
                            <input
                              type="radio"
                              name="sohojatri_type"
                              value="poem"
                              checked={sohojatriType === 'poem'}
                              onChange={() => {
                                setSohojatriType('poem');
                                if (formError) setFormError(null);
                              }}
                              className="accent-[#5A1313] cursor-pointer shrink-0"
                            />
                            <span>কবিতা (₹৫০ প্রতি কবিতা)</span>
                          </label>

                          <label
                            className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm cursor-pointer transition ${
                              sohojatriType === 'prose'
                                ? 'border-[#5A1313] bg-[#FAF3E6] text-[#3D1212] font-semibold'
                                : 'border-[#D4C0A1] bg-white text-[#5C4433] hover:bg-[#FAF6F0]'
                            }`}
                          >
                            <input
                              type="radio"
                              name="sohojatri_type"
                              value="prose"
                              checked={sohojatriType === 'prose'}
                              onChange={() => {
                                setSohojatriType('prose');
                                if (formError) setFormError(null);
                              }}
                              className="accent-[#5A1313] cursor-pointer shrink-0"
                            />
                            <span>গল্প / প্রবন্ধ / অন্যান্য (₹৩০০ প্রতি ১,৫০০ শব্দ)</span>
                          </label>
                        </div>
                      </div>

                      {sohojatriType === 'poem' ? (
                        <div>
                          <label
                            htmlFor="sohojatri-poem-count"
                            className="block text-xs sm:text-sm font-semibold text-[#3D1212] mb-1.5"
                          >
                            কবিতার সংখ্যা *
                          </label>
                          <input
                            id="sohojatri-poem-count"
                            required
                            type="number"
                            inputMode="numeric"
                            min={1}
                            step={1}
                            value={sohojatriPoemCount}
                            onChange={(e) => {
                              setSohojatriPoemCount(e.target.value);
                              if (formError) setFormError(null);
                            }}
                            placeholder="যেমন: 2"
                            className="w-full border border-[#D4C0A1] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#5A1313] focus:ring-2 focus:ring-[#D4A34D]/25 bg-white text-[#2B1512] tabular-nums"
                          />
                        </div>
                      ) : (
                        <div>
                          <label
                            htmlFor="sohojatri-prose-slots"
                            className="block text-xs sm:text-sm font-semibold text-[#3D1212] mb-1.5"
                          >
                            স্লটের সংখ্যা (প্রতি ১,৫০০ শব্দে ১টি স্লট) *
                          </label>
                          <input
                            id="sohojatri-prose-slots"
                            required
                            type="number"
                            inputMode="numeric"
                            min={1}
                            step={1}
                            value={sohojatriProseSlots}
                            onChange={(e) => {
                              setSohojatriProseSlots(e.target.value);
                              if (formError) setFormError(null);
                            }}
                            placeholder="যেমন: 1"
                            className="w-full border border-[#D4C0A1] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#5A1313] focus:ring-2 focus:ring-[#D4A34D]/25 bg-white text-[#2B1512] tabular-nums"
                          />
                        </div>
                      )}

                      <div className="rounded-lg bg-[#FAF3E6] border border-[#D8C3A5] px-3.5 py-2.5 text-xs sm:text-sm font-bold text-[#5A1313] flex items-center justify-between gap-2 flex-wrap tabular-nums">
                        <span>
                          মোট প্যাকেজ মূল্য: {calculatedAmount > 0 ? formatINR(calculatedAmount) : '₹0'}{' '}
                          <span className="font-semibold text-[#6B503B]">
                            {sohojatriType === 'poem'
                              ? `(${validPoemCount}টি কবিতা × ₹৫০)`
                              : `(${validProseSlots}টি স্লট × ₹৩০০)`}
                          </span>
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Author Name & WhatsApp */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-[#3D1212] mb-1.5">
                      লেখকের পুরো নাম (Author Name) *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#8C705B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        required
                        type="text"
                        value={authorName}
                        onChange={(e) => setAuthorName(e.target.value)}
                        placeholder="আপনার সম্পূর্ণ নাম লিখুন"
                        className="w-full border border-[#D4C0A1] rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-[#5A1313] focus:ring-2 focus:ring-[#D4A34D]/25 bg-white text-[#2B1512] placeholder:text-[#9E8775]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-[#3D1212] mb-1.5">
                      হোয়াটসঅ্যাপ নম্বর (10-digit WhatsApp) *
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#8C705B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        required
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={whatsapp}
                        onChange={(e) =>
                          setWhatsapp(e.target.value.replace(/\D/g, '').slice(0, 10))
                        }
                        placeholder="যেমন: 9830123456"
                        className="w-full border border-[#D4C0A1] rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-[#5A1313] focus:ring-2 focus:ring-[#D4A34D]/25 bg-white text-[#2B1512] placeholder:text-[#9E8775] tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                {/* Email & Manuscript Title */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-[#3D1212] mb-1.5">
                      ই-মেইল (Email) *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#8C705B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        required
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full border border-[#D4C0A1] rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-[#5A1313] focus:ring-2 focus:ring-[#D4A34D]/25 bg-white text-[#2B1512] placeholder:text-[#9E8775]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-[#3D1212] mb-1.5">
                      পাণ্ডুলিপির শিরোনাম (Manuscript Title) *
                    </label>
                    <div className="relative">
                      <BookMarked className="w-4 h-4 text-[#8C705B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        required
                        type="text"
                        value={manuscriptTitle}
                        onChange={(e) => setManuscriptTitle(e.target.value)}
                        placeholder="পাণ্ডুলিপির নাম লিখুন"
                        className="w-full border border-[#D4C0A1] rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-[#5A1313] focus:ring-2 focus:ring-[#D4A34D]/25 bg-white text-[#2B1512] placeholder:text-[#9E8775]"
                      />
                    </div>
                  </div>
                </div>

                {/* Genre & Approximate Word/Page Count */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-[#3D1212] mb-1.5">
                      বিভাগ (Genre) *
                    </label>
                    <div className="relative">
                      <Layers className="w-4 h-4 text-[#8C705B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        value={genre}
                        onChange={(e) => setGenre(e.target.value)}
                        className="w-full border border-[#D4C0A1] rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-[#5A1313] focus:ring-2 focus:ring-[#D4A34D]/25 bg-white text-[#2B1512] cursor-pointer"
                      >
                        {GENRE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-[#3D1212] mb-1.5">
                      আনুমানিক শব্দ বা পাতার সংখ্যা *
                    </label>
                    <div className="relative">
                      <Hash className="w-4 h-4 text-[#8C705B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        required
                        type="text"
                        value={pageOrWordCount}
                        onChange={(e) => setPageOrWordCount(e.target.value)}
                        placeholder="যেমন: ৩৫,০০০ শব্দ / ১৮০ পাতা"
                        className="w-full border border-[#D4C0A1] rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-[#5A1313] focus:ring-2 focus:ring-[#D4A34D]/25 bg-white text-[#2B1512] placeholder:text-[#9E8775]"
                      />
                    </div>
                  </div>
                </div>

                {/* Mandatory Consent Checkbox (Originality & Indemnity Declaration) */}
                <div className="rounded-xl bg-[#FAF3E6] border border-[#D8C3A5] p-4 sm:p-5">
                  <label className="flex items-start gap-3 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={consentChecked}
                      onChange={(e) => setConsentChecked(e.target.checked)}
                      className="mt-1 w-4 h-4 rounded border-[#A68A64] text-[#5A1313] accent-[#5A1313] focus:ring-[#5A1313] cursor-pointer shrink-0"
                    />
                    <span className="text-xs sm:text-sm font-medium text-[#3D2618] leading-relaxed">
                      আমি এই মর্মে ঘোষণা করছি যে, জমাকৃত পাণ্ডুলিপিটি সম্পূর্ণভাবে আমার নিজের মৌলিক সৃষ্টি এবং এতে কোনো তৃতীয় পক্ষের কপিরাইট বা আইনি অধিকার লঙ্ঘন করা হয়নি। এই লেখার মৌলিকত্ব বা কপিরাইট সংক্রান্ত ভবিষ্যতে কোনো আইনি জটিলতা বা দাবি উত্থাপিত হলে তার সম্পূর্ণ দায়ভার আমার নিজের থাকবে এবং এর জন্য HIJIBIJI Publisher কোনোভাবেই দায়ী থাকবে না। পাশাপাশি, আমি কর্মসূচির সমস্ত শর্তাবলী পড়েছি এবং{' '}
                      {formattedAmount
                        ? `নির্বাচিত মডেলের প্রযোজ্য ${formattedAmount} ফি প্রদানে সম্মত।`
                        : 'নির্বাচিত মডেলের প্রযোজ্য ফি প্রদানে সম্মত।'}
                    </span>
                  </label>
                </div>

                {/* Submit & Dynamic Cashfree CTA */}
                <div className="pt-1 space-y-2.5">
                  <button
                    type="submit"
                    disabled={
                      !termsAgreed ||
                      !consentChecked ||
                      submitting ||
                      (Boolean(selectedModel) && calculatedAmount <= 0)
                    }
                    className="w-full py-3.5 px-6 rounded-xl bg-[#5A1313] hover:bg-[#420C0C] text-[#FAF6F0] font-bold text-sm sm:text-base transition shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed min-h-[50px] tabular-nums"
                  >
                    <Lock className="w-4 h-4 text-[#E5B85B] shrink-0" />
                    <span>
                      {submitting
                        ? 'প্রক্রিয়াকরণ হচ্ছে...'
                        : calculatedAmount > 0
                          ? `${formattedAmount} পেমেন্ট করে জমা দিন`
                          : 'প্রকাশনা মডেল নির্বাচন করে পেমেন্ট করুন'}
                    </span>
                  </button>
                  <p className="text-[11px] text-center text-[#6B503B]">
                    ১০০% সুরক্ষিত ক্যাশফ্রি (Cashfree) পেমেন্ট গেটওয়ে · UPI / কার্ড / নেট ব্যাংকিং
                  </p>
                </div>
              </form>

              {/* Already Paid? Manuscript Upload Recovery Section */}
              <div className="px-6 py-4 sm:px-8 border-t border-[#E5D5BC] bg-[#FAF3E6]/70 space-y-3">
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setShowRecoveryBox((prev) => !prev);
                      setRecoveryError(null);
                    }}
                    className="text-xs sm:text-sm font-semibold text-[#5A1313] hover:text-[#3A0A0A] underline underline-offset-4 cursor-pointer transition"
                  >
                    ইতিমধ্যে পেমেন্ট করেছেন কিন্তু ফাইল আপলোড বাকি আছে? এখানে ক্লিক করুন
                  </button>
                </div>

                {showRecoveryBox && (
                  <form
                    onSubmit={handleRecoveryLookup}
                    className="rounded-xl bg-[#FFFDF9] border border-[#D8C3A5] p-4 sm:p-5 space-y-3 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs sm:text-sm font-bold text-[#3D1212]">
                          পরিশোধিত আবেদন খুঁজে পাণ্ডুলিপি আপলোড করুন
                        </p>
                        <p className="text-[11px] sm:text-xs text-[#6B503B] mt-0.5">
                          আপনার Submission ID (যেমন: HJB-ASP-XXXX) অথবা ১০ সংখ্যার WhatsApp নম্বর দিন
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowRecoveryBox(false);
                          setRecoveryError(null);
                        }}
                        aria-label="বন্ধ করুন"
                        className="p-1 rounded-lg text-[#8C705B] hover:text-[#3D1212] hover:bg-[#F4EAD8] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-[#8C705B] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={recoveryQuery}
                          onChange={(e) => {
                            setRecoveryQuery(e.target.value);
                            if (recoveryError) setRecoveryError(null);
                          }}
                          placeholder="HJB-ASP-1234 অথবা 9830123456"
                          disabled={recoveryLoading}
                          className="w-full border border-[#D4C0A1] rounded-xl pl-9 pr-3 py-2.5 text-xs sm:text-sm outline-none focus:border-[#5A1313] focus:ring-2 focus:ring-[#D4A34D]/25 bg-white text-[#2B1512]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={recoveryLoading || !recoveryQuery.trim()}
                        className="px-5 py-2.5 rounded-xl bg-[#5A1313] hover:bg-[#420C0C] text-[#FAF6F0] font-semibold text-xs sm:text-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                      >
                        {recoveryLoading ? 'খোঁজা হচ্ছে...' : 'আপলোড স্ক্রিন খুলুন'}
                      </button>
                    </div>

                    {recoveryError && (
                      <p className="text-xs font-medium text-red-700 flex items-start gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{recoveryError}</span>
                      </p>
                    )}
                  </form>
                )}
              </div>
            </section>
          </div>
        )}
      </main>

      <Footer onOpenPolicy={setActivePolicy} />
      <PolicyModal type={activePolicy} onClose={() => setActivePolicy(null)} />

      {/* Floating WhatsApp FAQ Group Button */}
      <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 print:hidden">
        {showWhatsappTooltip && (
          <div className="flex items-center gap-1.5 rounded-full bg-white border border-stone-200 shadow-lg pl-3.5 pr-2 py-2 text-xs font-semibold text-stone-800 max-w-[230px] sm:max-w-none leading-snug">
            <a
              href="https://chat.whatsapp.com/K5brQ2cjU1kKncxAPD276e"
              target="_blank"
              rel="noopener noreferrer"
              className="sm:whitespace-nowrap hover:text-emerald-800 transition"
            >
              প্রশ্ন আছে? FAQ গ্রুপে যুক্ত হোন
            </a>
            <button
              type="button"
              onClick={() => setShowWhatsappTooltip(false)}
              aria-label="লেবেল বন্ধ করুন"
              className="p-0.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        <a
          href="https://chat.whatsapp.com/K5brQ2cjU1kKncxAPD276e"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="প্রশ্ন আছে? WhatsApp FAQ গ্রুপে যুক্ত হোন"
          title="প্রশ্ন আছে? FAQ গ্রুপে যুক্ত হোন"
          className="w-14 h-14 rounded-full bg-[#25D366] text-white shadow-lg shadow-emerald-950/20 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform duration-200 shrink-0"
        >
          <MessageCircle className="w-7 h-7 fill-white/15" />
        </a>
      </div>
    </div>
  );
}
