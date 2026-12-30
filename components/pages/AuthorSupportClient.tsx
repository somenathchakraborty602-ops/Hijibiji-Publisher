'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  BookOpenCheck,
  Megaphone,
  Award,
  FileCheck2,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Lock,
  ExternalLink,
  ArrowLeft,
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

const EVALUATION_FEE = 500;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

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
    description: 'ধীরেসুস্থে ও সহজ শর্তে নিজের বই প্রকাশ করতে চান এমন লেখকদের জন্য।',
  },
  {
    value: 'Agrodut',
    label: 'অগ্রদূত — দ্রুত প্রকাশে প্রফেশনাল হাত',
    shortLabel: 'অগ্রদূত',
    description: 'প্রফেশনাল এডিটিং, কভার ও দ্রুত প্রোডাকশনে বই প্রকাশের জন্য।',
  },
  {
    value: 'Sohojatri',
    label: 'সহযাত্রী — যৌথ সাহিত্যযাত্রার আঙিনা',
    shortLabel: 'সহযাত্রী',
    description: 'যৌথ সংকলন ও কো-পাবলিশিং সাহিত্যযাত্রার জন্য।',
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
}) {
  try {
    const payload = {
      submission_code: record.submission_code || '',
      author_name: record.author_name || '',
      book_title: record.manuscript_title || '',
      submitted_date: new Date().toISOString().split('T')[0],
      isbn: 'Applied',
      publishing_model: record.publishing_model || '',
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
          'এই আবেদনটির ₹৫০০ পেমেন্ট এখনো পরিশোধিত (Paid) হিসেবে নথিভুক্ত হয়নি। পেমেন্ট সম্পন্ন করে আবার চেষ্টা করুন।'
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
      //    (Manuscript file will be uploaded in Step 2 after successful ₹500 payment)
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
        file_url: null,
      };

      let { data: insertedRow, error: insertErr } = await supabase
        .from('author_submissions')
        .insert(insertPayload)
        .select('*')
        .single();

      // Graceful fallback if 'publishing_model' column does not exist yet in Supabase
      if (insertErr && insertErr.message?.toLowerCase().includes('publishing_model')) {
        const { publishing_model: _omit, ...withoutModel } = insertPayload;
        void _omit;
        insertPayload = withoutModel;
        const retryRes = await supabase
          .from('author_submissions')
          .insert(insertPayload)
          .select('*')
          .single();
        insertedRow = retryRes.data;
        insertErr = retryRes.error;
      }

      // Graceful fallback if 'file_url' has a NOT NULL constraint in Supabase
      if (insertErr && insertErr.message?.toLowerCase().includes('file_url')) {
        insertPayload = { ...insertPayload, file_url: '' };
        const retryRes = await supabase
          .from('author_submissions')
          .insert(insertPayload)
          .select('*')
          .single();
        insertedRow = retryRes.data;
        insertErr = retryRes.error;
      }

      if (insertErr || !insertedRow) {
        throw new Error(
          insertErr?.message || 'আবেদন ডেটাবেসে সংরক্ষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
        );
      }

      const submissionRecord: SubmissionRecord = {
        ...(insertedRow as SubmissionRecord),
        publishing_model: (insertedRow as SubmissionRecord).publishing_model || selectedModel,
      };

      // 3. Create Cashfree v3 payment session for ₹500 via /api/create-cashfree-order
      setStatusMessage('₹৫০০ মূল্যায়ন ফি-এর জন্য ক্যাশফ্রি পেমেন্ট সেশন তৈরি হচ্ছে...');
      const returnUrl = `${window.location.origin}/author-support?submission_code=${submissionCode}`;
      const cfPayload = {
        order_id: submissionCode,
        order_amount: EVALUATION_FEE,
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

  const programTermsCards = [
    {
      num: '০১',
      title: 'বই ছাপানো ও ISBN ফ্রি',
      subtitle: 'Zero Publishing & ISBN Cost',
      desc: 'বই প্রকাশনা, কভার ডিজাইন, পেজ সেটিং, ISBN রেজিস্ট্রেশন বা প্রিন্টিংয়ের জন্য লেখকের কাছ থেকে কোনো প্রকাশনা মূল্য নেওয়া হয় না।',
      icon: BookOpenCheck,
    },
    {
      num: '০২',
      title: '৯০ দিনের লঞ্চ ক্যাম্পেইন ও প্রমোশন',
      subtitle: 'Dedicated Web Page & Print-on-Demand',
      desc: 'আপনার পাণ্ডুলিপিটি এডিটোরিয়াল বোর্ডের মাধ্যমে মূল্যায়ন ও প্রয়োজনীয় পরিমার্জন করে আমরা ৯০ দিনের একটি পূর্ণাঙ্গ প্রমোশন চালাব। প্রচারের সুবিধার্থে আপনার বইয়ের জন্য একটি ডেডিকেটেড ওয়েব পেজ তৈরি করা হবে এবং পাঠকের চাহিদা (Pre-booking/Demand) অনুযায়ী বই ছাপানো হবে।',
      icon: Megaphone,
    },
    {
      num: '০৩',
      title: 'লেখকের প্রাপ্য ও রয়্যালটি',
      subtitle: 'Author Copies & 10% Royalty',
      desc: 'বই প্রকাশিত হলে আপনি ২টি সৌজন্য কপি পাবেন, অতিরিক্ত কপিতে ৩০% ছাড় এবং বই বিক্রির লভ্যাংশের ১০% রয়্যালটি পাবেন।',
      icon: Award,
    },
    {
      num: '০৪',
      title: 'লঞ্চ ও এডিটোরিয়াল সেটআপ',
      subtitle: 'Editorial Review & Proof Checking',
      desc: 'এডিটোরিয়াল রিভিউ এবং প্রোফেশনাল প্রুফ চেকিং করা হবে। বইয়ের ডেডিকেটেড ওয়েব পেজ তৈরি করা হবে এবং আপনার বইয়ের প্রচার শুরু করা হবে।',
      icon: FileCheck2,
    },
    {
      num: '০৫',
      title: 'এককালীন ₹৫০০ ও ৯০ দিনের রিফান্ড গ্যারান্টি',
      subtitle: 'No Hidden Charges · 100% Refundable',
      desc: 'এককালীন ₹৫০০ প্রযোজ্য (এরপর আর কোনো লুকানো খরচ নেই)। আপনার পাণ্ডুলিপি মূল্যায়নের পর কোনো কারণে যদি ৯০ দিনের মধ্যে অনলাইন প্রমোশন শুরু করা না হয়, তবে পুরো টাকাটাই ফেরতযোগ্য।',
      icon: ShieldCheck,
    },
    {
      num: '০৬',
      title: 'আমাদের সম্পাদকীয় দৃষ্টিভঙ্গি',
      subtitle: 'Reader-Ready Enhancement',
      desc: "আমাদের মূল্যায়নের উদ্দেশ্য কোনো লেখাকে 'যোগ্য' বা 'অযোগ্য' বলে বিচার করা নয়; বরং আপনার পাণ্ডুলিপিটিকে আরও পাঠযোগ্য করে তুলে সঠিক পাঠকের কাছে পৌঁছে দেওয়া।",
      icon: Sparkles,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-amber-50/30 text-stone-900">
      <Navbar
        cartCount={cartCount}
        onOpenCart={() => {
          window.location.href = '/';
        }}
        activePath="/author-support"
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 flex-1 w-full space-y-8 sm:space-y-10">
        {/* Back link */}
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-stone-600 hover:text-emerald-800 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>হোমপেজে ফিরে যান</span>
          </Link>
          <span className="text-xs text-stone-500 hidden sm:inline">
            হিজিবিজি পাবলিশার্স · Author Launch & Support Program
          </span>
        </div>

        {/* Hero Banner (Emerald & Gold Publishing Theme) */}
        <section className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-amber-900/90 text-white shadow-xl border border-emerald-900/20 px-6 py-8 sm:px-10 sm:py-12">
          <div
            className="absolute inset-0 opacity-30 pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(circle at 85% 20%, rgba(251, 191, 36, 0.45), transparent 50%), radial-gradient(circle at 12% 85%, rgba(16, 185, 129, 0.35), transparent 45%)',
            }}
          />
          <div className="relative z-10 max-w-3xl space-y-3">
            <p className="text-xs sm:text-sm font-semibold text-amber-300 tracking-wide">
              হিজিবিজি পাবলিশার্স · Author Launch & Support Program
            </p>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold font-serif-bn leading-tight [text-wrap:balance]">
              আপনার মৌলিক পাণ্ডুলিপি পৌঁছে যাক বইপ্রেমী পাঠকের হাতে
            </h1>
            <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed max-w-2xl">
              নতুন ও প্রতিভাবান বাংলা লেখকদের পাশে দাঁড়াতে আমাদের বিশেষ উদ্যোগ। নিচে কর্মসূচির ৬টি স্পষ্ট নিয়মাবলী পড়ে আপনার পাণ্ডুলিপি জমা দিন।
            </p>
          </div>
        </section>

        {/* STEP 2: POST-PAYMENT UPLOAD SCREEN OR FINAL CONFIRMATION RECEIPT */}
        {receipt ? (
          !receipt.file_url || !receipt.file_url.trim() ? (
            /* STEP 2A: THANK YOU & POST-PAYMENT MANUSCRIPT UPLOAD SCREEN */
            <section className="max-w-2xl mx-auto bg-white rounded-3xl border border-emerald-200 shadow-xl overflow-hidden">
              <div className="bg-gradient-to-r from-emerald-900 to-emerald-800 px-6 py-7 text-center text-white space-y-2">
                <div className="w-16 h-16 rounded-full bg-white/15 border border-amber-300/60 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-9 h-9 text-amber-300" />
                </div>
                <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  ধাপ ২ / ২ · পাণ্ডুলিপি আপলোড
                </p>
                <h2 className="text-2xl font-bold font-serif-bn">
                  পেমেন্ট সফল হয়েছে! এবার আপনার পাণ্ডুলিপি আপলোড করুন
                </h2>
                <p className="text-xs sm:text-sm text-emerald-100">
                  আপনার ₹৫০০ মূল্যায়ন ফি গৃহীত হয়েছে। নিচে আপনার পাণ্ডুলিপির MS Word বা PDF ফাইল (.doc / .docx / .pdf) আপলোড করে আবেদন সম্পূর্ণ করুন।
                </p>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                {/* Primary IDs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200 p-4">
                    <p className="text-xs font-semibold text-emerald-800">Submission ID</p>
                    <p className="text-lg font-bold font-mono text-emerald-950 mt-1 tabular-nums">
                      {receipt.submission_code}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-amber-50/80 border border-amber-200 p-4">
                    <p className="text-xs font-semibold text-amber-900">Transaction ID</p>
                    <p className="text-sm sm:text-base font-bold font-mono text-stone-900 mt-1 break-all tabular-nums">
                      {receipt.transaction_id || 'VERIFIED'}
                    </p>
                  </div>
                </div>

                {/* Details summary */}
                <div className="rounded-2xl border border-stone-200 divide-y divide-stone-100 text-sm">
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-stone-500">লেখকের নাম</span>
                    <span className="font-semibold text-stone-900 text-right">
                      {receipt.author_name}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-stone-500">পাণ্ডুলিপির শিরোনাম</span>
                    <span className="font-semibold font-serif-bn text-stone-900 text-right">
                      {receipt.manuscript_title}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-stone-500">বিভাগ</span>
                    <span className="font-semibold text-stone-900 text-right">
                      {receipt.genre}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-stone-500">পেমেন্ট স্ট্যাটাস</span>
                    <span className="font-bold text-emerald-800 tabular-nums">₹৫০০ (Paid)</span>
                  </div>
                </div>

                {/* Post-payment .doc / .docx / .pdf File Upload Form */}
                <form onSubmit={handleManuscriptUpload} className="space-y-4">
                  <div className="space-y-2">
                    <label className="block text-xs sm:text-sm font-semibold text-stone-800">
                      পাণ্ডুলিপি ফাইল আপলোড করুন (MS Word বা PDF ফাইল (.doc / .docx / .pdf), সর্বোচ্চ 10MB) *
                    </label>

                    <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-emerald-800/40 bg-emerald-50/50 hover:bg-emerald-50/90 px-5 py-7 text-center cursor-pointer transition">
                      <div className="w-12 h-12 rounded-2xl bg-white border border-emerald-200 text-emerald-800 flex items-center justify-center shadow-2xs">
                        {manuscriptFile ? (
                          <FileText className="w-6 h-6 text-emerald-700" />
                        ) : (
                          <UploadCloud className="w-6 h-6 text-emerald-800" />
                        )}
                      </div>
                      {manuscriptFile ? (
                        <div className="space-y-0.5">
                          <p className="text-sm font-bold text-emerald-950 break-all">
                            {manuscriptFile.name}
                          </p>
                          <p className="text-xs text-stone-500 tabular-nums">
                            {(manuscriptFile.size / (1024 * 1024)).toFixed(2)} MB · পরিবর্তন করতে ক্লিক করুন
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-0.5">
                          <p className="text-sm font-semibold text-stone-800">
                            ডিভাইস থেকে আপনার পাণ্ডুলিপির MS Word বা PDF ফাইল (.doc / .docx / .pdf) নির্বাচন করুন
                          </p>
                          <p className="text-xs text-stone-500">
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
                      <p className="text-xs font-medium text-red-600 flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{fileError}</span>
                      </p>
                    )}

                    {uploadError && (
                      <div className="rounded-2xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-700 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{uploadError}</span>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={!manuscriptFile || uploadingManuscript}
                    className="w-full py-3.5 px-6 rounded-2xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-sm sm:text-base transition shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <UploadCloud className="w-4 h-4 text-amber-300 shrink-0" />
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
            <section className="max-w-2xl mx-auto bg-white rounded-3xl border border-emerald-200 shadow-xl overflow-hidden">
              <div className="bg-gradient-to-r from-emerald-900 to-emerald-800 px-6 py-7 text-center text-white space-y-2">
                <div className="w-16 h-16 rounded-full bg-white/15 border border-amber-300/60 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-9 h-9 text-amber-300" />
                </div>
                <h2 className="text-2xl font-bold font-serif-bn">
                  আপনার পাণ্ডুলিপি সফলভাবে জমা হয়েছে!
                </h2>
                <p className="text-xs sm:text-sm text-emerald-100">
                  হিজিবিজি পাবলিশার্স Author Launch & Support Program — অফিসিয়াল কনফার্মেশন রসিদ
                </p>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                {/* Primary IDs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200 p-4">
                    <p className="text-xs font-semibold text-emerald-800">Submission ID</p>
                    <p className="text-lg font-bold font-mono text-emerald-950 mt-1 tabular-nums">
                      {receipt.submission_code}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-amber-50/80 border border-amber-200 p-4">
                    <p className="text-xs font-semibold text-amber-900">Transaction ID</p>
                    <p className="text-sm sm:text-base font-bold font-mono text-stone-900 mt-1 break-all tabular-nums">
                      {receipt.transaction_id || 'VERIFIED'}
                    </p>
                  </div>
                </div>

                {/* Details summary */}
                <div className="rounded-2xl border border-stone-200 divide-y divide-stone-100 text-sm">
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-stone-500">লেখকের নাম</span>
                    <span className="font-semibold text-stone-900 text-right">
                      {receipt.author_name}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-stone-500">পাণ্ডুলিপির শিরোনাম</span>
                    <span className="font-semibold font-serif-bn text-stone-900 text-right">
                      {receipt.manuscript_title}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-stone-500">বিভাগ</span>
                    <span className="font-semibold text-stone-900 text-right">
                      {receipt.genre}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-stone-500">আপলোডকৃত ফাইল</span>
                    <span className="font-semibold text-emerald-800 text-right inline-flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      <span className="break-all">
                        {uploadedFileName || 'পাণ্ডুলিপি ফাইল সংযুক্ত (.doc / .docx / .pdf)'}
                      </span>
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between gap-4">
                    <span className="text-stone-500">পরিশোধিত মূল্যায়ন ফি</span>
                    <span className="font-bold text-emerald-800 tabular-nums">₹৫০০ (Paid)</span>
                  </div>
                </div>

                {/* Originality & Copyright Declaration Confirmation Note */}
                <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200 px-4 py-3.5 flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>মৌলিকত্ব ও কপিরাইট ঘোষণাপত্র গৃহীত হয়েছে</span>
                </div>

                {/* 90-Day Promotion & Refund Guarantee Box */}
                <div className="rounded-2xl bg-gradient-to-br from-amber-50 to-emerald-50/60 border border-amber-200 p-4 sm:p-5 flex items-start gap-3">
                  <CalendarClock className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs sm:text-sm text-stone-700 leading-relaxed">
                    <p className="font-bold text-emerald-950">
                      ৯০ দিনের অনলাইন প্রমোশন শুরু ও ১০০% রিফান্ড গ্যারান্টি
                    </p>
                    <p>
                      আপনার পাণ্ডুলিপি আমাদের সম্পাদকমণ্ডলীর কাছে পৌঁছে গেছে। মূল্যায়নের পর কোনো কারণে যদি ৯০ দিনের মধ্যে আপনার বইয়ের অনলাইন প্রমোশন শুরু করা না হয়, তবে আপনার পরিশোধিত ₹৫০০ সম্পূর্ণ ফেরত দেওয়া হবে।
                    </p>
                  </div>
                </div>

                {/* Receipt Actions */}
                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex-1 py-3 px-4 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-semibold text-sm transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>রসিদ প্রিন্ট / সেভ করুন</span>
                  </button>
                  <Link
                    href="/"
                    className="flex-1 py-3 px-4 rounded-2xl bg-emerald-800 hover:bg-emerald-900 text-white font-semibold text-sm transition flex items-center justify-center gap-2"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>হোমপেজে ফিরে যান</span>
                  </Link>
                </div>
              </div>
            </section>
          )
        ) : (
          <>
            {/* 1. TOP PROGRAM TERMS SECTION (6 Clean Cards) */}
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div className="max-w-3xl">
                  <h2 className="text-xl sm:text-2xl font-bold font-serif-bn text-stone-900">
                    Author Launch & Support Program-এর ৬টি মূল নিয়মাবলী
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-600 mt-1 leading-relaxed">
                    আমাদের মূল্যায়নের উদ্দেশ্য কোনো লেখাকে &apos;যোগ্য&apos; বা &apos;অযোগ্য&apos; বলে বিচার করা নয়; বরং আপনার পাণ্ডুলিপিটিকে আরও পাঠযোগ্য করে তুলে সঠিক পাঠকের কাছে পৌঁছে দেওয়া।
                  </p>
                </div>
                <span className="text-xs font-semibold text-emerald-800 tabular-nums shrink-0">
                  এককালীন মূল্যায়ন ফি: ₹৫০০
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {programTermsCards.map((card) => {
                  const IconComp = card.icon;
                  return (
                    <article
                      key={card.num}
                      className="bg-white rounded-3xl border border-stone-200/90 shadow-xs p-5 sm:p-6 flex flex-col justify-between space-y-4 hover:border-amber-300 hover:shadow-md transition"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-800 flex items-center justify-center">
                            <IconComp className="w-5 h-5" />
                          </div>
                          <span className="text-xs font-bold font-mono text-amber-800/80 tabular-nums">
                            {card.num}
                          </span>
                        </div>
                        <div>
                          <h3 className="text-base sm:text-lg font-bold font-serif-bn text-stone-900 leading-snug">
                            {card.title}
                          </h3>
                          <p className="text-[11px] font-medium text-emerald-800/80 mt-0.5">
                            {card.subtitle}
                          </p>
                        </div>
                        <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                          {card.desc}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* PENDING CASHFREE SESSION VERIFICATION BANNER */}
            {pendingSession && (
              <section className="max-w-3xl mx-auto bg-white rounded-3xl border-2 border-emerald-700 shadow-lg p-6 sm:p-8 space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-emerald-800 uppercase tracking-wide">
                      পেমেন্ট সেশন তৈরি হয়েছে (₹৫০০)
                    </p>
                    <h3 className="text-xl font-bold font-serif-bn text-stone-900">
                      Submission ID: <span className="font-mono text-emerald-900">{pendingSession.record.submission_code}</span>
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                      আপনার আবেদন <strong>&ldquo;{pendingSession.record.manuscript_title}&rdquo;</strong> নিবন্ধিত হয়েছে (Status: Pending)। ক্যাশফ্রি পেমেন্ট সম্পন্ন হলে পাণ্ডুলিপি আপলোড স্ক্রিন স্বয়ংক্রিয়ভাবে খুলে যাবে। যদি UPI QR দিয়ে পেমেন্ট করার পর পপ-আপ বন্ধ হয়ে গিয়ে থাকে, তবে নিচের বাটনে ক্লিক করুন।
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingSession(null)}
                    aria-label="বন্ধ করুন"
                    className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {formError && (
                  <div className="rounded-2xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-700 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={confirmingPaid}
                    onClick={handleReopenCashfreeModal}
                    className="py-3 px-4 rounded-2xl border border-emerald-800/30 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 font-semibold text-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>ক্যাশফ্রি পেমেন্ট পপ-আপ পুনরায় খুলুন</span>
                  </button>
                  <button
                    type="button"
                    disabled={confirmingPaid}
                    onClick={handleConfirmPaymentComplete}
                    className="py-3 px-4 rounded-2xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-sm transition shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4 text-amber-300" />
                    <span>
                      {confirmingPaid
                        ? 'যাচাই হচ্ছে...'
                        : 'পেমেন্ট সম্পন্ন হয়েছে? পাণ্ডুলিপি আপলোড করুন'}
                    </span>
                  </button>
                </div>
              </section>
            )}

            {/* 2. STEP 1: DETAILS & PAYMENT FORM (Manuscript upload happens in Step 2 after payment) */}
            <section className="max-w-3xl mx-auto bg-white rounded-3xl border border-stone-200/90 shadow-md overflow-hidden">
              <div className="px-6 py-5 sm:px-8 sm:py-6 border-b border-stone-100 bg-gradient-to-r from-emerald-50/70 via-amber-50/50 to-white">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 mb-1">
                  ধাপ ১ / ২ · লেখক ও পাণ্ডুলিপির তথ্য এবং ₹৫০০ মূল্যায়ন ফি
                </p>
                <h2 className="text-xl sm:text-2xl font-bold font-serif-bn text-stone-900">
                  পাণ্ডুলিপি জমা দেওয়ার আবেদন ফর্ম
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 mt-1">
                  প্রথমে আপনার তথ্য দিয়ে ₹৫০০ মূল্যায়ন ফি পরিশোধ করুন; সফল পেমেন্টের পরপরই পরবর্তী ধাপে আপনার MS Word বা PDF ফাইল (.doc / .docx / .pdf) আপলোড করতে পারবেন।
                </p>
              </div>

              <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
                {formError && !pendingSession && (
                  <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-xs sm:text-sm text-red-700 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                {statusMessage && (
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-xs sm:text-sm text-emerald-900 flex items-center gap-3">
                    <div className="w-4 h-4 border-2 border-emerald-800 border-t-transparent rounded-full animate-spin shrink-0" />
                    <span className="font-medium">{statusMessage}</span>
                  </div>
                )}

                {/* Mandatory Terms & Agreement Consent Checkbox (Top of Form) */}
                <div className="rounded-2xl bg-amber-50/80 border border-amber-200 p-4 sm:p-5">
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
                      className="mt-1 w-4 h-4 rounded border-stone-400 text-emerald-800 accent-emerald-800 focus:ring-emerald-700 cursor-pointer shrink-0"
                    />
                    <label
                      htmlFor="terms-agreement-checkbox"
                      className="text-xs sm:text-sm font-medium text-stone-800 leading-relaxed cursor-pointer"
                    >
                      আমি পাণ্ডুলিপি সাবমিট করার আগে{' '}
                      <a
                        href="https://docs.google.com/document/d/1b2XX5VSM4ZBB4xq1ULnmyqhZZiEfM43y1GwbLRWdTMY/edit?usp=sharing"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="underline font-bold text-emerald-900 hover:text-emerald-700 transition"
                      >
                        নিয়মাবলি ও শর্তাবলি (Terms &amp; Guidelines)
                      </a>{' '}
                      ভালোভাবে পড়েছি এবং বুঝেছি। আমার কোনো প্রশ্ন থাকলে নিচের WhatsApp বাটনে ক্লিক করে FAQ গ্রুপে জেনে নেবো।
                    </label>
                  </div>
                </div>

                {/* Publishing Model Dropdown (Required First Field) */}
                <div className="space-y-2.5">
                  <div>
                    <label
                      htmlFor="publishing-model-select"
                      className="block text-xs sm:text-sm font-semibold text-stone-800 mb-1.5"
                    >
                      প্রকাশনা মডেল নির্বাচন করুন *
                    </label>
                    <div className="relative">
                      <BookOpenCheck className="w-4 h-4 text-emerald-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        id="publishing-model-select"
                        required
                        value={selectedModel}
                        onChange={(e) => {
                          setSelectedModel(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        className="w-full border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 bg-white cursor-pointer"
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
                      <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-950 leading-relaxed">
                        <span className="font-bold">{activeModel.shortLabel}:</span>{' '}
                        {activeModel.description}
                      </div>
                    );
                  })()}
                </div>

                {/* Author Name & WhatsApp */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-stone-800 mb-1.5">
                      লেখকের পুরো নাম (Author Name) *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        required
                        type="text"
                        value={authorName}
                        onChange={(e) => setAuthorName(e.target.value)}
                        placeholder="আপনার সম্পূর্ণ নাম লিখুন"
                        className="w-full border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-stone-800 mb-1.5">
                      হোয়াটসঅ্যাপ নম্বর (10-digit WhatsApp) *
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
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
                        className="w-full border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 bg-white tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                {/* Email & Manuscript Title */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-stone-800 mb-1.5">
                      ই-মেইল (Email) *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        required
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-stone-800 mb-1.5">
                      পাণ্ডুলিপির শিরোনাম (Manuscript Title) *
                    </label>
                    <div className="relative">
                      <BookMarked className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        required
                        type="text"
                        value={manuscriptTitle}
                        onChange={(e) => setManuscriptTitle(e.target.value)}
                        placeholder="পাণ্ডুলিপির নাম লিখুন"
                        className="w-full border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 bg-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Genre & Approximate Word/Page Count */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-stone-800 mb-1.5">
                      বিভাগ (Genre) *
                    </label>
                    <div className="relative">
                      <Layers className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        value={genre}
                        onChange={(e) => setGenre(e.target.value)}
                        className="w-full border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 bg-white cursor-pointer"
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
                    <label className="block text-xs sm:text-sm font-semibold text-stone-800 mb-1.5">
                      আনুমানিক শব্দ বা পাতার সংখ্যা *
                    </label>
                    <div className="relative">
                      <Hash className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        required
                        type="text"
                        value={pageOrWordCount}
                        onChange={(e) => setPageOrWordCount(e.target.value)}
                        placeholder="যেমন: ৩৫,০০০ শব্দ / ১৮০ পাতা"
                        className="w-full border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 bg-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Mandatory Consent Checkbox (Originality & Indemnity Declaration) */}
                <div className="rounded-2xl bg-amber-50/70 border border-amber-200/90 p-4 sm:p-5">
                  <label className="flex items-start gap-3 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={consentChecked}
                      onChange={(e) => setConsentChecked(e.target.checked)}
                      className="mt-1 w-4 h-4 rounded border-stone-400 text-emerald-800 focus:ring-emerald-700 cursor-pointer shrink-0"
                    />
                    <span className="text-xs sm:text-sm font-medium text-stone-800 leading-relaxed">
                      আমি এই মর্মে ঘোষণা করছি যে, জমাকৃত পাণ্ডুলিপিটি সম্পূর্ণভাবে আমার নিজের মৌলিক সৃষ্টি এবং এতে কোনো তৃতীয় পক্ষের কপিরাইট বা আইনি অধিকার লঙ্ঘন করা হয়নি। এই লেখার মৌলিকত্ব বা কপিরাইট সংক্রান্ত ভবিষ্যতে কোনো আইনি জটিলতা বা দাবি উত্থাপিত হলে তার সম্পূর্ণ দায়ভার আমার নিজের থাকবে এবং এর জন্য HIJIBIJI Publisher কোনোভাবেই দায়ী থাকবে না। পাশাপাশি, আমি কর্মসূচির সমস্ত শর্তাবলী পড়েছি এবং এককালীন ₹৫০০ মূল্যায়ন ফি প্রদানে সম্মত।
                    </span>
                  </label>
                </div>

                {/* Submit & Cashfree ₹500 CTA */}
                <div className="pt-1 space-y-2.5">
                  <button
                    type="submit"
                    disabled={!termsAgreed || !consentChecked || submitting}
                    className="w-full py-3.5 px-6 rounded-2xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-sm sm:text-base transition shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Lock className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>
                      {submitting
                        ? 'প্রক্রিয়াকরণ হচ্ছে...'
                        : '₹৫০০ মূল্যায়ন ফি পরিশোধ করুন (পরবর্তী ধাপে পাণ্ডুলিপি আপলোড)'}
                    </span>
                  </button>
                  <p className="text-[11px] text-center text-stone-500">
                    ১০০% সুরক্ষিত ক্যাশফ্রি (Cashfree) পেমেন্ট গেটওয়ে · UPI / কার্ড / নেট ব্যাংকিং
                  </p>
                </div>
              </form>

              {/* Already Paid? Manuscript Upload Recovery Section */}
              <div className="px-6 py-4 sm:px-8 border-t border-stone-100 bg-stone-50/70 space-y-3">
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setShowRecoveryBox((prev) => !prev);
                      setRecoveryError(null);
                    }}
                    className="text-xs sm:text-sm font-semibold text-emerald-800 hover:text-emerald-950 underline underline-offset-4 cursor-pointer transition"
                  >
                    ইতিমধ্যে পেমেন্ট করেছেন কিন্তু ফাইল আপলোড বাকি আছে? এখানে ক্লিক করুন
                  </button>
                </div>

                {showRecoveryBox && (
                  <form
                    onSubmit={handleRecoveryLookup}
                    className="rounded-2xl bg-white border border-emerald-200 p-4 sm:p-5 space-y-3 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs sm:text-sm font-bold text-stone-900">
                          পরিশোধিত আবেদন খুঁজে পাণ্ডুলিপি আপলোড করুন
                        </p>
                        <p className="text-[11px] sm:text-xs text-stone-500 mt-0.5">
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
                        className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={recoveryQuery}
                          onChange={(e) => {
                            setRecoveryQuery(e.target.value);
                            if (recoveryError) setRecoveryError(null);
                          }}
                          placeholder="HJB-ASP-1234 অথবা 9830123456"
                          disabled={recoveryLoading}
                          className="w-full border border-stone-300 rounded-xl pl-9 pr-3 py-2.5 text-xs sm:text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 bg-white"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={recoveryLoading || !recoveryQuery.trim()}
                        className="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-semibold text-xs sm:text-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                      >
                        {recoveryLoading ? 'খোঁজা হচ্ছে...' : 'আপলোড স্ক্রিন খুলুন'}
                      </button>
                    </div>

                    {recoveryError && (
                      <p className="text-xs font-medium text-red-600 flex items-start gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{recoveryError}</span>
                      </p>
                    )}
                  </form>
                )}
              </div>
            </section>
          </>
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
