'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ShieldAlert,
  ExternalLink,
  PackageCheck,
  BookOpen,
  TicketPercent,
  RotateCw,
  BookMarked,
  Layers,
  PlusCircle,
  Edit,
  Trash2,
  Check,
  Tag,
  Phone,
  FileText,
  UploadCloud,
  LogOut,
  Search,
  MessageCircle,
  Image as ImageIcon,
  Link2,
  Feather,
  Download,
  Mail,
  AlertTriangle,
  Clock,
  IndianRupee,
  ShieldCheck,
  Briefcase,
  Calendar,
  MapPin,
  CheckCircle2,
  Users,
} from 'lucide-react';
import {
  supabase,
  Book,
  Coupon,
  Order,
  INITIAL_BOOKS,
  BannerSlide,
  BOOK_STATUS_OPTIONS,
  BookStatusValue,
  normalizeBookStatus,
  getBookFormats,
  fetchBannerSlides,
  extractStoragePathFromUrl,
} from '@/lib/supabase';
import { BookStatusBadge } from '@/components/BookStatusBadge';
import { CampaignTeamTab } from '@/components/admin/CampaignTeamTab';

const ADMIN_PIN = 'some@1051';

type AdminOrder = Order & { applied_coupon?: string | null };
type AdminBook = Book & {
  allowed_coupons?: string[] | null;
  active_coupons?: string[] | null;
};
type AdminCoupon = Omit<Coupon, 'discount_type'> & {
  discount_type?: 'percentage' | 'flat' | 'fixed' | string;
  promoter_name?: string | null;
};

interface AuthorSubmission {
  id: string;
  submission_code: string;
  author_name: string;
  whatsapp: string;
  email: string;
  manuscript_title: string;
  genre: string;
  page_or_word_count?: string | null;
  file_url?: string | null;
  payment_status: string;
  transaction_id?: string | null;
  review_status?: string | null;
  created_at: string;
  refund_deadline?: string | null;
  declaration_accepted?: boolean | null;
  declaration_timestamp?: string | null;
}

const AUTHOR_REVIEW_STATUS_OPTIONS = [
  'New',
  'Under Review',
  'Feedback Report Sent',
  'Selected for 30-Day Promo',
  'Rejected / Refunded',
] as const;

const AUTHOR_EVALUATION_FEE = 500;
const DAY_MS = 1000 * 60 * 60 * 24;

interface JobApplication {
  id: string;
  created_at: string;
  full_name: string;
  whatsapp_number: string;
  dob: string;
  city: string;
  preferred_slot: string;
  experience?: string | null;
  status?: string | null;
}

const JOB_STATUS_OPTIONS = ['Pending', 'Shortlisted', 'Trial', 'Rejected'] as const;
type JobStatusOption = (typeof JOB_STATUS_OPTIONS)[number];
const HIGHLIGHTED_DRIVER_NUMBERS = new Set([4, 5, 6, 8]);

function calculateNumerologyDriverNumber(dob?: string | null): number | null {
  if (!dob) return null;
  const trimmed = dob.trim();
  let day = NaN;

  // Prefer explicit YYYY-MM-DD / DD-MM-YYYY day parsing to avoid timezone shifts
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    day = parseInt(isoMatch[3], 10);
  } else {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      day = parsed.getDate();
    }
  }

  if (Number.isNaN(day) || day < 1 || day > 31) return null;

  let n = day;
  while (n > 9) {
    n = String(n)
      .split('')
      .reduce((acc, digit) => acc + parseInt(digit, 10), 0);
  }
  return n;
}

function formatAppliedDateEn(isoDate?: string | null): string {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const PROMOTER_CACHE_KEY = 'hijibiji_coupon_promoters';

function readPromoterCache(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(PROMOTER_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writePromoterCache(code: string, promoterName: string) {
  if (typeof window === 'undefined') return;
  try {
    const cache = readPromoterCache();
    if (promoterName) {
      cache[code] = promoterName;
    } else {
      delete cache[code];
    }
    localStorage.setItem(PROMOTER_CACHE_KEY, JSON.stringify(cache));
  } catch {}
}

export default function AdminPage() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      try {
        return sessionStorage.getItem('hijibiji_admin_auth') === 'true';
      } catch {}
    }
    return false;
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);

  // Active tab: 'orders' | 'books' | 'coupons' | 'banners' | 'author-support' | 'job-applications' | 'campaign-team'
  const [activeTab, setActiveTab] = useState<
    | 'orders'
    | 'books'
    | 'coupons'
    | 'banners'
    | 'author-support'
    | 'job-applications'
    | 'campaign-team'
  >('orders');

  // Orders State
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderSearch, setOrderSearch] = useState('');

  // Books State
  const [books, setBooks] = useState<AdminBook[]>([]);
  const [booksLoading, setBooksLoading] = useState(false);
  const [savingBook, setSavingBook] = useState(false);

  // Book Form State
  const [editBookId, setEditBookId] = useState<string | null>(null);
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookIsbn, setBookIsbn] = useState('');
  const [priceEbook, setPriceEbook] = useState('');
  const [discountEbook, setDiscountEbook] = useState('');
  const [pricePaperback, setPricePaperback] = useState('');
  const [discountPaperback, setDiscountPaperback] = useState('');
  const [priceHardcover, setPriceHardcover] = useState('');
  const [discountHardcover, setDiscountHardcover] = useState('');
  const [bookDesc, setBookDesc] = useState('');
  const [bookStatus, setBookStatus] = useState<BookStatusValue>('প্রকাশিত');
  const [bookGenre, setBookGenre] = useState('');
  const [bookPageCount, setBookPageCount] = useState('');
  const [bookPublishYear, setBookPublishYear] = useState('২০২৬ (কলকাতা)');
  const [selectedBookCoupons, setSelectedBookCoupons] = useState<string[]>([]);
  const [existingCoverUrl, setExistingCoverUrl] = useState('');
  const [existingSalesBannerUrl, setExistingSalesBannerUrl] = useState('');
  const [existingPdfUrl, setExistingPdfUrl] = useState('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [salesBannerFile, setSalesBannerFile] = useState<File | null>(null);
  const [salesBannerPreview, setSalesBannerPreview] = useState('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);

  // Coupons State
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [couponsLoading, setCouponsLoading] = useState(false);
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponPromoter, setCouponPromoter] = useState('');
  const [couponDiscountType, setCouponDiscountType] = useState<'percentage' | 'flat'>('percentage');
  const [couponValue, setCouponValue] = useState('');
  const [couponMin, setCouponMin] = useState('0');
  const [couponIsActive, setCouponIsActive] = useState(true);

  // Banners State (Supabase 'banners' table, up to 3 banners)
  const [banners, setBanners] = useState<BannerSlide[]>([]);
  const [bannersLoading, setBannersLoading] = useState(false);
  const [savingBanner, setSavingBanner] = useState(false);

  // Banner Upload Form State
  const [bannerImageFile, setBannerImageFile] = useState<File | null>(null);
  const [bannerPreviewUrl, setBannerPreviewUrl] = useState<string>('');
  const [bannerLinkUrl, setBannerLinkUrl] = useState<string>('');
  const [bannerSortOrder, setBannerSortOrder] = useState<1 | 2 | 3>(1);

  // Author Support Submissions State
  const [authorSubmissions, setAuthorSubmissions] = useState<AuthorSubmission[]>([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [submissionsError, setSubmissionsError] = useState<string | null>(null);
  const [submissionFilter, setSubmissionFilter] = useState<'All' | 'Paid' | 'Pending'>('All');
  const [updatingSubmissionId, setUpdatingSubmissionId] = useState<string | null>(null);
  const [nowTimestamp, setNowTimestamp] = useState<number>(() => Date.now());

  // Job Applications State
  const [jobApplications, setJobApplications] = useState<JobApplication[]>([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [jobStatusFilter, setJobStatusFilter] = useState<'All' | JobStatusOption>('All');
  const [jobSearch, setJobSearch] = useState('');
  const [updatingJobId, setUpdatingJobId] = useState<string | null>(null);
  const [jobToast, setJobToast] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);

  // --- Orders Logic ---
  const loadOrders = React.useCallback(async () => {
    setOrdersLoading(true);
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setOrders(data || []);
    } catch (err) {
      console.warn('Orders fetch note:', err);
      if (orders.length === 0) {
        setOrders([
          {
            id: 'HB_SAMPLE_01',
            created_at: new Date().toISOString(),
            customer_name: 'অনির্বাণ সেন',
            customer_phone: '9830123456',
            shipping_address: '১২/বি, কলেজ স্ট্রিট, কলকাতা, পিন: 700073',
            total_amount: 210,
            order_items: 'শিমলায় সংকট (Paperback) x1',
            payment_status: 'SUCCESS',
          },
        ]);
      }
    } finally {
      setOrdersLoading(false);
    }
  }, [orders.length]);

  // --- Books Logic ---
  const loadBooks = React.useCallback(async () => {
    setBooksLoading(true);
    try {
      const { data, error } = await supabase
        .from('books')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        setBooks(data);
      } else {
        setBooks(INITIAL_BOOKS);
      }
    } catch {
      setBooks(INITIAL_BOOKS);
    } finally {
      setBooksLoading(false);
    }
  }, []);

  // --- Coupons Logic ---
  const loadCoupons = React.useCallback(async () => {
    setCouponsLoading(true);
    try {
      const { data, error } = await supabase
        .from('coupons')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        const promoterCache = readPromoterCache();
        const hydrated: AdminCoupon[] = (data as AdminCoupon[]).map((c) => ({
          ...c,
          promoter_name: c.promoter_name || promoterCache[c.code] || null,
        }));
        setCoupons(hydrated);
      } else {
        setCoupons([]);
      }
    } catch {
      setCoupons([]);
    } finally {
      setCouponsLoading(false);
    }
  }, []);

  // --- Banners Logic (Supabase 'banners' table) ---
  const loadBanners = React.useCallback(async () => {
    setBannersLoading(true);
    try {
      const loaded = await fetchBannerSlides(3);
      setBanners(loaded);
    } catch (err) {
      console.warn('Could not load banners from Supabase:', err);
    } finally {
      setBannersLoading(false);
    }
  }, []);

  // --- Author Support Submissions Logic ---
  const loadAuthorSubmissions = React.useCallback(async () => {
    setSubmissionsLoading(true);
    setSubmissionsError(null);
    try {
      const { data, error } = await supabase
        .from('author_submissions')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAuthorSubmissions((data || []) as AuthorSubmission[]);
      setNowTimestamp(Date.now());
    } catch (err: any) {
      console.warn('Could not load author submissions from Supabase:', err);
      setSubmissionsError(
        err?.message || 'পাণ্ডুলিপির তালিকা লোড করতে সমস্যা হয়েছে।'
      );
    } finally {
      setSubmissionsLoading(false);
    }
  }, []);

  const handleReviewStatusChange = async (submissionId: string, nextStatus: string) => {
    setUpdatingSubmissionId(submissionId);
    setSubmissionsError(null);
    const previous = authorSubmissions;
    setAuthorSubmissions((prev) =>
      prev.map((item) =>
        item.id === submissionId ? { ...item, review_status: nextStatus } : item
      )
    );
    try {
      const { error } = await supabase
        .from('author_submissions')
        .update({ review_status: nextStatus })
        .eq('id', submissionId);

      if (error) throw error;
    } catch (err: any) {
      setAuthorSubmissions(previous);
      setSubmissionsError(
        'রিভিউ স্ট্যাটাস আপডেট করতে সমস্যা হয়েছে: ' + (err?.message || 'অজানা ত্রুটি')
      );
    } finally {
      setUpdatingSubmissionId(null);
    }
  };

  const handlePaymentStatusChange = async (
    sub: AuthorSubmission,
    nextStatus: 'Paid' | 'Pending'
  ) => {
    const currentlyPaid = (sub.payment_status || '').trim().toLowerCase() === 'paid';
    if ((nextStatus === 'Paid' && currentlyPaid) || (nextStatus === 'Pending' && !currentlyPaid)) {
      return;
    }

    let updatePayload: { payment_status: string; transaction_id?: string };

    if (nextStatus === 'Paid') {
      const enteredValue = window.prompt(
        'পেমেন্ট রেফারেন্স / UPI Transaction ID লিখুন (ঐচ্ছিক):',
        sub.transaction_id || 'MANUAL-UPI'
      );
      if (enteredValue === null) {
        return;
      }
      const trimmedTxId = enteredValue.trim() || 'MANUAL-UPI';
      updatePayload = {
        payment_status: 'Paid',
        transaction_id: trimmedTxId,
      };
    } else {
      const confirmed = window.confirm(
        'আপনি কি নিশ্চিতভাবে এই পেমেন্ট স্ট্যাটাস Paid থেকে Pending-এ পরিবর্তন করতে চান?'
      );
      if (!confirmed) {
        return;
      }
      updatePayload = {
        payment_status: 'Pending',
      };
    }

    setUpdatingSubmissionId(sub.id);
    setSubmissionsError(null);
    const previous = authorSubmissions;

    setAuthorSubmissions((prev) =>
      prev.map((item) =>
        item.id === sub.id ? { ...item, ...updatePayload } : item
      )
    );

    try {
      const { error } = await supabase
        .from('author_submissions')
        .update(updatePayload)
        .eq('id', sub.id);

      if (error) throw error;
    } catch (err: any) {
      setAuthorSubmissions(previous);
      setSubmissionsError(
        'পেমেন্ট স্ট্যাটাস আপডেট করতে সমস্যা হয়েছে: ' + (err?.message || 'অজানা ত্রুটি')
      );
    } finally {
      setUpdatingSubmissionId(null);
    }
  };

  const handleDeleteSubmission = async (sub: AuthorSubmission) => {
    const confirmed = window.confirm(
      'আপনি কি নিশ্চিতভাবে এই এন্ট্রিটি স্থায়ীভাবে ডিলিট করতে চান?'
    );
    if (!confirmed) return;

    setUpdatingSubmissionId(sub.id);
    setSubmissionsError(null);
    try {
      const { error } = await supabase
        .from('author_submissions')
        .delete()
        .eq('id', sub.id);

      if (error) throw error;

      // Attempt to remove manuscript file from Supabase 'manuscripts' storage bucket if file_url exists
      if (sub.file_url && sub.file_url.trim()) {
        const storageInfo = extractStoragePathFromUrl(sub.file_url);
        const bucketName = storageInfo?.bucket || 'manuscripts';
        const filePath =
          storageInfo?.path ||
          decodeURIComponent(sub.file_url.split('/manuscripts/')[1] || '').trim();

        if (filePath) {
          await supabase.storage
            .from(bucketName)
            .remove([filePath])
            .catch((storageErr) => {
              console.warn('Could not remove manuscript file from storage:', storageErr);
            });
        }
      }

      setAuthorSubmissions((prev) => prev.filter((item) => item.id !== sub.id));
    } catch (err: any) {
      setSubmissionsError(
        'এন্ট্রি ডিলিট করতে সমস্যা হয়েছে: ' + (err?.message || 'অজানা ত্রুটি')
      );
    } finally {
      setUpdatingSubmissionId(null);
    }
  };

  // --- Job Applications Logic ---
  const showJobToast = React.useCallback(
    (message: string, type: 'success' | 'error' = 'success') => {
      setJobToast({ message, type });
    },
    []
  );

  useEffect(() => {
    if (!jobToast) return;
    const timer = setTimeout(() => {
      setJobToast(null);
    }, 3500);
    return () => clearTimeout(timer);
  }, [jobToast]);

  const loadJobApplications = React.useCallback(async () => {
    setJobsLoading(true);
    setJobsError(null);
    try {
      const { data, error } = await supabase
        .from('job_applications')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setJobApplications((data || []) as JobApplication[]);
    } catch (err: any) {
      console.warn('Could not load job applications from Supabase:', err);
      setJobsError(
        err?.message || 'চাকরির আবেদনগুলোর তালিকা লোড করতে সমস্যা হয়েছে।'
      );
    } finally {
      setJobsLoading(false);
    }
  }, []);

  const handleJobStatusChange = async (
    applicationId: string,
    applicantName: string,
    nextStatus: JobStatusOption
  ) => {
    setUpdatingJobId(applicationId);
    setJobsError(null);
    const previous = jobApplications;
    setJobApplications((prev) =>
      prev.map((item) =>
        item.id === applicationId ? { ...item, status: nextStatus } : item
      )
    );

    try {
      const { error } = await supabase
        .from('job_applications')
        .update({ status: nextStatus })
        .eq('id', applicationId);

      if (error) throw error;
      showJobToast(
        `${applicantName}-এর স্ট্যাটাস "${nextStatus}"-এ আপডেট হয়েছে।`,
        'success'
      );
    } catch (err: any) {
      setJobApplications(previous);
      const errMsg =
        'স্ট্যাটাস আপডেট করতে সমস্যা হয়েছে: ' + (err?.message || 'অজানা ত্রুটি');
      setJobsError(errMsg);
      showJobToast(errMsg, 'error');
    } finally {
      setUpdatingJobId(null);
    }
  };

  const handleDeleteJobApplication = async (app: JobApplication) => {
    const confirmed = window.confirm(
      `আপনি কি নিশ্চিতভাবে ${app.full_name}-এর আবেদনটি স্থায়ীভাবে ডিলিট করতে চান?`
    );
    if (!confirmed) return;

    setUpdatingJobId(app.id);
    setJobsError(null);
    try {
      const { error } = await supabase
        .from('job_applications')
        .delete()
        .eq('id', app.id);

      if (error) throw error;
      setJobApplications((prev) => prev.filter((item) => item.id !== app.id));
      showJobToast(`${app.full_name}-এর আবেদন ডিলিট করা হয়েছে।`, 'success');
    } catch (err: any) {
      const errMsg =
        'আবেদন ডিলিট করতে সমস্যা হয়েছে: ' + (err?.message || 'অজানা ত্রুটি');
      setJobsError(errMsg);
      showJobToast(errMsg, 'error');
    } finally {
      setUpdatingJobId(null);
    }
  };

  // Fetch data on login
  useEffect(() => {
    if (!isAuthenticated) return;
    const timer = setTimeout(() => {
      loadOrders();
      loadBooks();
      loadCoupons();
      loadBanners();
      loadAuthorSubmissions();
      loadJobApplications();
    }, 0);
    return () => clearTimeout(timer);
  }, [
    isAuthenticated,
    loadOrders,
    loadBooks,
    loadCoupons,
    loadBanners,
    loadAuthorSubmissions,
    loadJobApplications,
  ]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === ADMIN_PIN) {
      setIsAuthenticated(true);
      setPinError(false);
      try {
        sessionStorage.setItem('hijibiji_admin_auth', 'true');
      } catch {}
    } else {
      setPinError(true);
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setPinInput('');
    try {
      sessionStorage.removeItem('hijibiji_admin_auth');
    } catch {}
  };

  const handleOrderStatusChange = async (orderId: string, actionValue: string) => {
    if (actionValue === 'DELETE') {
      if (!confirm('আপনি কি নিশ্চিত এই অর্ডারটি স্থায়ীভাবে মুছে ফেলতে চান?')) return;
      try {
        await supabase.from('orders').delete().eq('id', orderId);
        setOrders((prev) => prev.filter((o) => o.id !== orderId));
      } catch (e: any) {
        alert('অর্ডার ডিলিট করতে সমস্যা হয়েছে: ' + e?.message);
      }
    } else {
      try {
        await supabase
          .from('orders')
          .update({ payment_status: actionValue })
          .eq('id', orderId);
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, payment_status: actionValue } : o))
        );
      } catch (e: any) {
        alert('স্ট্যাটাস আপডেট করতে সমস্যা হয়েছে: ' + e?.message);
      }
    }
  };

  const startEditBook = (book: AdminBook) => {
    const hasExplicitFormats =
      book.price_ebook != null || book.price_paperback != null || book.price_hardcover != null;

    setEditBookId(book.id);
    setExistingCoverUrl(book.cover_image_url || '');
    setExistingSalesBannerUrl(book.sales_banner_url || '');
    setSalesBannerPreview(book.sales_banner_url || '');
    setExistingPdfUrl(book.pdf_url || '');
    setBookTitle(book.title);
    setBookAuthor(book.author);
    setBookIsbn(book.isbn || '');
    setBookGenre(book.genre || '');
    setBookPageCount(
      book.page_count !== null && book.page_count !== undefined ? String(book.page_count) : ''
    );
    setBookPublishYear(book.publish_year || '২০২৬ (কলকাতা)');
    const assigned = Array.isArray(book.allowed_coupons)
      ? book.allowed_coupons
      : Array.isArray(book.active_coupons)
      ? book.active_coupons
      : [];
    setSelectedBookCoupons(assigned.map((c) => String(c).toUpperCase()));
    setPriceEbook(book.price_ebook ? String(book.price_ebook) : '');
    setDiscountEbook(book.discount_ebook ? String(book.discount_ebook) : '');
    setPricePaperback(
      hasExplicitFormats
        ? book.price_paperback
          ? String(book.price_paperback)
          : ''
        : book.price
        ? String(book.price)
        : ''
    );
    setDiscountPaperback(
      hasExplicitFormats
        ? book.discount_paperback
          ? String(book.discount_paperback)
          : ''
        : book.discount_price
        ? String(book.discount_price)
        : ''
    );
    setPriceHardcover(book.price_hardcover ? String(book.price_hardcover) : '');
    setDiscountHardcover(book.discount_hardcover ? String(book.discount_hardcover) : '');
    setBookDesc(book.description || '');
    setBookStatus(normalizeBookStatus(book.book_status));
    setCoverFile(null);
    setSalesBannerFile(null);
    setPdfFile(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetBookForm = () => {
    setEditBookId(null);
    setExistingCoverUrl('');
    setExistingSalesBannerUrl('');
    setSalesBannerPreview('');
    setExistingPdfUrl('');
    setBookTitle('');
    setBookAuthor('');
    setBookIsbn('');
    setBookGenre('');
    setBookPageCount('');
    setBookPublishYear('২০২৬ (কলকাতা)');
    setSelectedBookCoupons([]);
    setPriceEbook('');
    setDiscountEbook('');
    setPricePaperback('');
    setDiscountPaperback('');
    setPriceHardcover('');
    setDiscountHardcover('');
    setBookDesc('');
    setBookStatus('প্রকাশিত');
    setCoverFile(null);
    setSalesBannerFile(null);
    setPdfFile(null);
  };

  const toggleBookCoupon = (code: string) => {
    const upper = code.toUpperCase();
    setSelectedBookCoupons((prev) =>
      prev.includes(upper) ? prev.filter((c) => c !== upper) : [...prev, upper]
    );
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBook(true);

    try {
      let coverUrl = existingCoverUrl;
      let salesBannerUrl = existingSalesBannerUrl;
      let pdfUrl = existingPdfUrl;

      // Upload Cover File if provided
      if (coverFile) {
        const fileExt = coverFile.name.split('.').pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
        const { error: upErr } = await supabase.storage
          .from('book-covers')
          .upload(fileName, coverFile);

        if (!upErr) {
          const { data: pubData } = supabase.storage
            .from('book-covers')
            .getPublicUrl(fileName);
          coverUrl = pubData.publicUrl;
        } else {
          console.warn('Storage upload note:', upErr.message);
        }
      }

      // Upload Sales Page Banner (1920x600px) to 'book-banners' bucket if provided
      if (salesBannerFile) {
        const bExt = (salesBannerFile.name.split('.').pop() || 'jpg').toLowerCase();
        const bName = `sales-banner-${Date.now()}-${Math.random()
          .toString(36)
          .substring(2, 8)}.${bExt}`;
        const { error: bErr } = await supabase.storage
          .from('book-banners')
          .upload(bName, salesBannerFile, {
            contentType: salesBannerFile.type || 'image/jpeg',
            upsert: true,
          });

        if (!bErr) {
          const { data: bPubData } = supabase.storage
            .from('book-banners')
            .getPublicUrl(bName);
          salesBannerUrl = bPubData.publicUrl;
        } else {
          throw new Error(`সেলস পেজ ব্যানার আপলোড করতে সমস্যা হয়েছে: ${bErr.message}`);
        }
      }

      // Upload PDF File if provided
      if (pdfFile) {
        const pExt = pdfFile.name.split('.').pop();
        const pName = `pdf-${Date.now()}-${Math.random().toString(36).substring(2)}.${pExt}`;
        const { error: pErr } = await supabase.storage
          .from('book-pdfs')
          .upload(pName, pdfFile);

        if (!pErr) {
          const { data: pPubData } = supabase.storage
            .from('book-pdfs')
            .getPublicUrl(pName);
          pdfUrl = pPubData.publicUrl;
        } else {
          console.warn('PDF storage upload note:', pErr.message);
        }
      }

      const pEbook = priceEbook ? Number(priceEbook) : null;
      const dEbook = discountEbook ? Number(discountEbook) : null;
      const pPaper = pricePaperback ? Number(pricePaperback) : null;
      const dPaper = discountPaperback ? Number(discountPaperback) : null;
      const pHard = priceHardcover ? Number(priceHardcover) : null;
      const dHard = discountHardcover ? Number(discountHardcover) : null;

      const basePrice = pPaper || pEbook || pHard || 300;
      const baseDiscount = dPaper || dEbook || dHard || null;

      const baseBookPayload = {
        title: bookTitle.trim(),
        author: bookAuthor.trim(),
        isbn: bookIsbn.trim() || null,
        genre: bookGenre.trim() || null,
        page_count: bookPageCount.trim() || null,
        publish_year: bookPublishYear.trim() || '২০২৬ (কলকাতা)',
        price: basePrice,
        discount_price: baseDiscount,
        price_ebook: pEbook,
        discount_ebook: dEbook,
        price_paperback: pPaper,
        discount_paperback: dPaper,
        price_hardcover: pHard,
        discount_hardcover: dHard,
        description: bookDesc.trim(),
        cover_image_url:
          coverUrl ||
          'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=600&q=80',
        sales_banner_url: salesBannerUrl || null,
        pdf_url: pdfUrl || null,
        book_status: bookStatus,
      };

      const saveBookRecord = async (couponColumn: 'allowed_coupons' | 'active_coupons') => {
        const payload = {
          ...baseBookPayload,
          [couponColumn]: selectedBookCoupons,
        };
        if (editBookId) {
          return supabase.from('books').update(payload).eq('id', editBookId);
        }
        return supabase.from('books').insert(payload);
      };

      // Primary save to 'allowed_coupons'; automatic fallback to 'active_coupons' if DB uses that column
      let { error } = await saveBookRecord('allowed_coupons');
      if (error && error.message?.toLowerCase().includes('allowed_coupons')) {
        const fallbackRes = await saveBookRecord('active_coupons');
        error = fallbackRes.error;
      }

      if (error) throw error;

      alert(
        editBookId
          ? 'বইটির তথ্য, মূল্য ও কুপন সফলভাবে আপডেট হয়েছে!'
          : 'নতুন বইটি সফলভাবে ক্যাটালগে যুক্ত হয়েছে!'
      );

      resetBookForm();
      loadBooks();
    } catch (err: any) {
      alert('বই সংরক্ষণে সমস্যা হয়েছে: ' + err?.message);
    } finally {
      setSavingBook(false);
    }
  };

  const handleDeleteBook = async (id: string) => {
    if (!confirm('আপনি কি নিশ্চিত বইটি ক্যাটালগ থেকে মুছে ফেলতে চান?')) return;
    try {
      await supabase.from('books').delete().eq('id', id);
      setBooks((prev) => prev.filter((b) => b.id !== id));
    } catch (e: any) {
      alert('বই মুছতে সমস্যা হয়েছে: ' + e?.message);
    }
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponCode.trim().toUpperCase();
    const promoter = couponPromoter.trim();
    const val = Number(couponValue);
    const min = Number(couponMin || 0);

    if (!code || !val || val <= 0) {
      alert('সঠিক কুপন কোড ও ছাড়ের পরিমাণ দিন।');
      return;
    }

    setSavingCoupon(true);
    try {
      const fullPayload: Record<string, any> = {
        code,
        promoter_name: promoter || null,
        discount_type: couponDiscountType,
        discount_value: val,
        min_order_value: min,
        is_active: couponIsActive,
      };

      let { error } = await supabase.from('coupons').insert(fullPayload);

      // Automatic fallback if 'promoter_name' column is not yet created in Supabase 'coupons' table
      if (error && error.message?.toLowerCase().includes('promoter_name')) {
        const fallbackPayload = {
          code,
          discount_type: couponDiscountType,
          discount_value: val,
          min_order_value: min,
          is_active: couponIsActive,
        };
        const retryRes = await supabase.from('coupons').insert(fallbackPayload);
        error = retryRes.error;
      }

      if (error) throw error;

      if (promoter) {
        writePromoterCache(code, promoter);
      }

      setCouponCode('');
      setCouponPromoter('');
      setCouponDiscountType('percentage');
      setCouponValue('');
      setCouponMin('0');
      setCouponIsActive(true);
      loadCoupons();
      alert(`কুপন "${code}" সফলভাবে তৈরি হয়েছে!`);
    } catch (e: any) {
      alert('কুপন তৈরি করতে ত্রুটি: ' + e?.message);
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleToggleCouponActive = async (coupon: AdminCoupon) => {
    const nextActive = !coupon.is_active;
    try {
      const query = coupon.id
        ? supabase.from('coupons').update({ is_active: nextActive }).eq('id', coupon.id)
        : supabase.from('coupons').update({ is_active: nextActive }).eq('code', coupon.code);
      const { error } = await query;
      if (error) throw error;

      setCoupons((prev) =>
        prev.map((c) =>
          (coupon.id ? c.id === coupon.id : c.code === coupon.code)
            ? { ...c, is_active: nextActive }
            : c
        )
      );
    } catch (e: any) {
      alert('কুপন স্ট্যাটাস পরিবর্তন করতে ত্রুটি: ' + e?.message);
    }
  };

  const handleDeleteCoupon = async (id?: string, code?: string) => {
    if (!confirm('আপনি কি নিশ্চিত কুপনটি স্থায়ীভাবে মুছে ফেলতে চান?')) return;
    try {
      if (id) {
        await supabase.from('coupons').delete().eq('id', id);
      } else if (code) {
        await supabase.from('coupons').delete().eq('code', code);
      }
      if (code) writePromoterCache(code, '');
      setCoupons((prev) => prev.filter((c) => (id ? c.id !== id : c.code !== code)));
    } catch (e: any) {
      alert('ত্রুটি: ' + e?.message);
    }
  };

  // --- Banner Photo Upload Helpers ---
  const fileToCompressedDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = document.createElement('img');
        img.onload = () => {
          const maxWidth = 1600;
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(String(reader.result));
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        };
        img.onerror = () => resolve(String(reader.result));
        img.src = String(reader.result);
      };
      reader.onerror = () => reject(new Error('ছবি পড়া যায়নি।'));
      reader.readAsDataURL(file);
    });

  const handleBannerFileChange = async (file: File | null) => {
    setBannerImageFile(file);
    if (!file) {
      setBannerPreviewUrl('');
      return;
    }
    try {
      const preview = await fileToCompressedDataUrl(file);
      setBannerPreviewUrl(preview);
    } catch {
      setBannerPreviewUrl('');
    }
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerImageFile) {
      alert('দয়া করে একটি ব্যানার ফটো নির্বাচন করুন।');
      return;
    }
    setSavingBanner(true);

    try {
      const fileExt = (bannerImageFile.name.split('.').pop() || 'jpg').toLowerCase();
      const fileName = `banner-${bannerSortOrder}-${Date.now()}-${Math.random()
        .toString(36)
        .substring(2, 8)}.${fileExt}`;

      let publicUrl = '';

      // 1. Primary upload to Supabase Storage bucket named 'banners'
      const { error: bannersBucketErr } = await supabase.storage
        .from('banners')
        .upload(fileName, bannerImageFile, {
          contentType: bannerImageFile.type || 'image/jpeg',
          upsert: true,
        });

      if (!bannersBucketErr) {
        const { data: pubData } = supabase.storage
          .from('banners')
          .getPublicUrl(fileName);
        publicUrl = pubData.publicUrl;
      } else {
        // Automatic fallback to existing 'book-covers' bucket if 'banners' bucket is not created yet
        console.warn('Supabase banners bucket upload note:', bannersBucketErr.message);
        const { error: fallbackErr } = await supabase.storage
          .from('book-covers')
          .upload(fileName, bannerImageFile, {
            contentType: bannerImageFile.type || 'image/jpeg',
            upsert: true,
          });

        if (fallbackErr) {
          throw new Error(
            `Supabase Storage-এ ব্যানার আপলোড করা যায়নি (${bannersBucketErr.message}).`
          );
        }

        const { data: pubData } = supabase.storage
          .from('book-covers')
          .getPublicUrl(fileName);
        publicUrl = pubData.publicUrl;
      }

      if (!publicUrl) {
        throw new Error('ব্যানার ছবির পাবলিক URL তৈরি করা যায়নি।');
      }

      // 2. Replace any existing banner in the same display order slot (1, 2, or 3)
      const existingInSlot = banners.filter((b) => Number(b.sort_order) === bannerSortOrder);
      for (const oldBanner of existingInSlot) {
        await supabase.from('banners').delete().eq('id', oldBanner.id);
        const oldStorage = extractStoragePathFromUrl(oldBanner.image_url);
        if (oldStorage) {
          await supabase.storage
            .from(oldStorage.bucket)
            .remove([oldStorage.path])
            .catch(() => {});
        }
      }

      // 3. Insert new banner record into Supabase 'banners' table
      const { error: insertErr } = await supabase.from('banners').insert({
        image_url: publicUrl,
        link_url: bannerLinkUrl.trim() || null,
        sort_order: bannerSortOrder,
        is_active: true,
      });

      if (insertErr) {
        throw insertErr;
      }

      // 4. Reload active banners and notify Homepage
      const refreshed = await fetchBannerSlides(3);
      setBanners(refreshed);
      try {
        window.dispatchEvent(new Event('hijibiji_banners_updated'));
      } catch {}

      setBannerImageFile(null);
      setBannerPreviewUrl('');
      setBannerLinkUrl('');
      const nextSlot = ([1, 2, 3] as const).find(
        (slot) => !refreshed.some((b) => Number(b.sort_order) === slot)
      );
      if (nextSlot) setBannerSortOrder(nextSlot);

      alert(`ব্যানার #${bannerSortOrder} সফলভাবে সংরক্ষিত হয়েছে!`);
    } catch (err: any) {
      alert('ব্যানার আপলোড করতে ত্রুটি: ' + err?.message);
    } finally {
      setSavingBanner(false);
    }
  };

  const handleDeleteBanner = async (banner: BannerSlide) => {
    if (!confirm(`আপনি কি নিশ্চিত ব্যানার #${banner.sort_order} মুছে ফেলতে চান?`)) return;
    try {
      const { error: delErr } = await supabase
        .from('banners')
        .delete()
        .eq('id', banner.id);

      if (delErr) throw delErr;

      const storageInfo = extractStoragePathFromUrl(banner.image_url);
      if (storageInfo) {
        await supabase.storage
          .from(storageInfo.bucket)
          .remove([storageInfo.path])
          .catch(() => {});
      }

      const refreshed = await fetchBannerSlides(3);
      setBanners(refreshed);
      try {
        window.dispatchEvent(new Event('hijibiji_banners_updated'));
      } catch {}
    } catch (e: any) {
      alert('ব্যানার মুছতে ত্রুটি: ' + e?.message);
    }
  };

  // --- Filtered Orders ---
  const filteredOrders = orders.filter((o) => {
    const q = orderSearch.toLowerCase();
    return (
      o.customer_name?.toLowerCase().includes(q) ||
      o.customer_phone?.toLowerCase().includes(q) ||
      o.order_items?.toLowerCase().includes(q) ||
      o.id?.toLowerCase().includes(q) ||
      o.shipping_address?.toLowerCase().includes(q) ||
      o.applied_coupon?.toLowerCase().includes(q)
    );
  });

  // --- Author Support Derived Metrics & Filters ---
  const isPaidSubmission = (sub: AuthorSubmission) =>
    (sub.payment_status || '').trim().toLowerCase() === 'paid';

  const getSubmissionDaysInfo = (sub: AuthorSubmission) => {
    const createdMs = new Date(sub.created_at).getTime();
    const daysElapsed = Number.isNaN(createdMs)
      ? 0
      : Math.floor((nowTimestamp - createdMs) / DAY_MS);

    const deadlineMs = sub.refund_deadline
      ? new Date(sub.refund_deadline).getTime()
      : Number.isNaN(createdMs)
      ? NaN
      : createdMs + 90 * DAY_MS;

    const daysRemaining = Number.isNaN(deadlineMs)
      ? null
      : Math.ceil((deadlineMs - nowTimestamp) / DAY_MS);

    const normalizedReview = (sub.review_status || 'New').trim();
    const isUrgent75Alert =
      isPaidSubmission(sub) &&
      daysElapsed > 75 &&
      (normalizedReview === 'New' || normalizedReview === 'Under Review');

    return { daysElapsed, daysRemaining, isUrgent75Alert };
  };

  const paidSubmissionsCount = authorSubmissions.filter(isPaidSubmission).length;
  const pendingSubmissionsCount = authorSubmissions.length - paidSubmissionsCount;
  const totalCollectedFee = paidSubmissionsCount * AUTHOR_EVALUATION_FEE;
  const refundReserveBuffer = Math.round(totalCollectedFee * 0.2);
  const urgentSubmissionsCount = authorSubmissions.filter(
    (sub) => getSubmissionDaysInfo(sub).isUrgent75Alert
  ).length;

  const filteredSubmissions = authorSubmissions.filter((sub) => {
    if (submissionFilter === 'Paid') return isPaidSubmission(sub);
    if (submissionFilter === 'Pending') return !isPaidSubmission(sub);
    return true;
  });

  // --- Job Applications Derived Metrics & Filters ---
  const normalizeJobStatus = (status?: string | null): JobStatusOption => {
    const clean = (status || 'Pending').trim().toLowerCase();
    if (clean === 'shortlisted') return 'Shortlisted';
    if (clean === 'trial') return 'Trial';
    if (clean === 'rejected') return 'Rejected';
    return 'Pending';
  };

  const pendingJobApplicationsCount = jobApplications.filter(
    (app) => normalizeJobStatus(app.status) === 'Pending'
  ).length;

  const filteredJobApplications = jobApplications.filter((app) => {
    const normalizedStatus = normalizeJobStatus(app.status);
    if (jobStatusFilter !== 'All' && normalizedStatus !== jobStatusFilter) {
      return false;
    }
    const q = jobSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (app.full_name || '').toLowerCase().includes(q) ||
      (app.city || '').toLowerCase().includes(q)
    );
  });

  // Login Gate
  if (!isAuthenticated) {
    return (
      <div className="fixed inset-0 z-50 bg-stone-900/90 backdrop-blur-md flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full shadow-2xl text-center border border-amber-100">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-800 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold font-serif-bn text-stone-900">অ্যাডমিন প্রবেশ</h2>
          <p className="text-xs text-stone-500 mt-1 mb-6">হিজিবিজি পাবলিশার্স ব্যাকঅফিস</p>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <input
                required
                type="password"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError(false);
                }}
                placeholder="গোপন পাসওয়ার্ড দিন"
                className="w-full text-center border border-stone-300 rounded-xl px-4 py-3 text-sm focus:border-emerald-700 outline-none"
              />
              {pinError && (
                <p className="text-xs text-red-600 mt-1">ভুল পাসওয়ার্ড! সঠিক পাসওয়ার্ড দিন।</p>
              )}
            </div>
            <button
              type="submit"
              className="w-full bg-emerald-800 hover:bg-emerald-900 text-white font-semibold py-3 rounded-xl transition shadow-md cursor-pointer"
            >
              প্রবেশ করুন
            </button>
            <div className="pt-2">
              <Link href="/" className="text-xs text-stone-500 hover:text-stone-800 underline">
                ওয়েবসাইটে ফিরে যান
              </Link>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Dashboard
  return (
    <div className="min-h-screen bg-stone-100 text-stone-900 flex flex-col">
      {/* Topbar */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-amber-200 p-0.5 overflow-hidden flex items-center justify-center">
              <Image
                src="/logo.png"
                alt="হিজিবিজি"
                width={36}
                height={36}
                className="w-full h-full object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold font-serif-bn text-emerald-950">
                হিজিবিজি পাবলিশার্স
              </h1>
              <p className="text-[11px] text-stone-500">কন্ট্রোল ড্যাশবোর্ড</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              target="_blank"
              className="text-xs bg-stone-100 hover:bg-stone-200 text-stone-700 px-3 py-2 rounded-xl font-medium flex items-center gap-1.5 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>ওয়েবসাইট দেখুন</span>
            </Link>
            <button
              onClick={handleLogout}
              type="button"
              className="text-xs text-red-600 hover:bg-red-50 px-3 py-2 rounded-xl font-medium transition flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>লগআউট</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 flex-1 w-full space-y-6">
        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-stone-200 pb-2">
          <button
            onClick={() => setActiveTab('orders')}
            type="button"
            className={`px-4 py-2 font-semibold text-xs sm:text-sm rounded-xl transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'bg-white text-stone-600 hover:bg-stone-100'
            }`}
          >
            <PackageCheck className="w-4 h-4" />
            <span>গ্রাহকদের অর্ডারসমূহ ({orders.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('books')}
            type="button"
            className={`px-4 py-2 font-semibold text-xs sm:text-sm rounded-xl transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'books'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'bg-white text-stone-600 hover:bg-stone-100'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>বই ক্যাটালগ ও এডিট ({books.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('coupons')}
            type="button"
            className={`px-4 py-2 font-semibold text-xs sm:text-sm rounded-xl transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'coupons'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'bg-white text-stone-600 hover:bg-stone-100'
            }`}
          >
            <TicketPercent className="w-4 h-4" />
            <span>Coupon Manager (কুপন) ({coupons.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('banners')}
            type="button"
            className={`px-4 py-2 font-semibold text-xs sm:text-sm rounded-xl transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'banners'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'bg-white text-stone-600 hover:bg-stone-100'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>হোম পেজ ব্যানার (Banners) ({banners.length}/3)</span>
          </button>

          <button
            onClick={() => setActiveTab('author-support')}
            type="button"
            className={`px-4 py-2 font-semibold text-xs sm:text-sm rounded-xl transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'author-support'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'bg-white text-stone-600 hover:bg-stone-100'
            }`}
          >
            <Feather className="w-4 h-4" />
            <span>Author Support (পাণ্ডুলিপি) ({authorSubmissions.length})</span>
            {urgentSubmissionsCount > 0 && (
              <span className="ml-0.5 bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {urgentSubmissionsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('job-applications')}
            type="button"
            className={`px-4 py-2 font-semibold text-xs sm:text-sm rounded-xl transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'job-applications'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'bg-white text-stone-600 hover:bg-stone-100'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>Job Applications</span>
            <span
              title="Pending Applications"
              className={`ml-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                pendingJobApplicationsCount > 0
                  ? 'bg-amber-400 text-stone-950'
                  : 'bg-stone-200 text-stone-700'
              }`}
            >
              {pendingJobApplicationsCount}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('campaign-team')}
            type="button"
            className={`px-4 py-2 font-semibold text-xs sm:text-sm rounded-xl transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'campaign-team'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'bg-white text-stone-600 hover:bg-stone-100'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Campaign &amp; Team</span>
          </button>
        </div>

        {/* 1. ORDERS SECTION */}
        {activeTab === 'orders' && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold font-serif-bn text-stone-900">
                  সাম্প্রতিক অর্ডার ও কুরিয়ার তথ্য
                </h3>
                <p className="text-xs text-stone-500">
                  কোন বই ও ফরম্যাট অর্ডার হয়েছে, ঠিকানা ও পেমেন্ট হিস্ট্রি
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="অর্ডার খুঁজুন..."
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    className="text-xs border border-stone-300 rounded-xl px-3 py-2 pl-8 focus:border-emerald-700 outline-none bg-white"
                  />
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2.5" />
                </div>

                <button
                  onClick={loadOrders}
                  type="button"
                  className="text-xs bg-white border border-stone-300 hover:bg-stone-50 px-3 py-2 rounded-xl font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${ordersLoading ? 'animate-spin' : ''}`} />
                  <span>রিফ্রেশ</span>
                </button>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-stone-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-stone-50 text-stone-600 border-b border-stone-200 uppercase font-semibold">
                    <tr>
                      <th className="p-3.5">তারিখ</th>
                      <th className="p-3.5">অর্ডারকৃত বই ও সংস্করণ</th>
                      <th className="p-3.5">গ্রাহকের নাম ও ফোন</th>
                      <th className="p-3.5">ডেলিভারি ঠিকানা ও পিন</th>
                      <th className="p-3.5">অ্যামাউন্ট</th>
                      <th className="p-3.5">স্ট্যাটাস / অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-stone-700">
                    {ordersLoading ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-stone-400">
                          অর্ডার রিফ্রেশ হচ্ছে...
                        </td>
                      </tr>
                    ) : filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-stone-400">
                          এখনও কোনো অর্ডার পাওয়া যায়নি।
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((order) => {
                        const dateStr = new Date(order.created_at).toLocaleDateString('bn-BD', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        });
                        const currentStatus = (order.payment_status || 'PENDING').toUpperCase();

                        return (
                          <tr key={order.id} className="hover:bg-amber-50/30 transition">
                            <td className="p-3.5 text-stone-500 whitespace-nowrap">{dateStr}</td>
                            <td className="p-3.5 space-y-1.5">
                              <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-950 font-bold px-3 py-1.5 rounded-lg text-xs border border-emerald-200 shadow-2xs">
                                <BookMarked className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
                                <span>{order.order_items || 'হিজিবিজি বই সম্ভার'}</span>
                              </span>
                              {order.applied_coupon && (
                                <div>
                                  <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-950 font-bold px-2.5 py-0.5 rounded-md text-[11px] border border-amber-300 shadow-2xs font-mono">
                                    <Tag className="w-3 h-3 text-amber-800 shrink-0" />
                                    <span>কুপন: {order.applied_coupon}</span>
                                  </span>
                                </div>
                              )}
                            </td>
                            <td className="p-3.5 font-medium text-stone-900">
                              <div className="font-bold">{order.customer_name}</div>
                              <div className="flex items-center gap-2 mt-0.5">
                                <a
                                  href={`tel:${order.customer_phone}`}
                                  className="text-emerald-700 underline text-xs font-semibold flex items-center gap-1"
                                >
                                  <Phone className="w-3 h-3" />
                                  <span>{order.customer_phone}</span>
                                </a>
                                <a
                                  href={`https://wa.me/91${order.customer_phone.replace(/\D/g, '')}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-emerald-600 hover:text-emerald-700"
                                  title="WhatsApp এ বার্তা দিন"
                                >
                                  <MessageCircle className="w-3 h-3" />
                                </a>
                              </div>
                            </td>
                            <td className="p-3.5 max-w-xs text-stone-600 leading-snug">
                              {order.shipping_address}
                            </td>
                            <td className="p-3.5 font-bold font-serif-bn text-stone-900 whitespace-nowrap text-sm">
                              ₹{order.total_amount}
                            </td>
                            <td className="p-3.5 whitespace-nowrap">
                              <select
                                value={currentStatus}
                                onChange={(e) =>
                                  handleOrderStatusChange(order.id, e.target.value)
                                }
                                className={`text-xs font-semibold rounded-xl px-2.5 py-1.5 border outline-none cursor-pointer transition shadow-2xs ${
                                  currentStatus === 'DELIVERED' || currentStatus === 'SUCCESS'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                    : 'bg-amber-50 text-amber-800 border-amber-300'
                                }`}
                              >
                                <option value="PENDING">⏳ Pending (পেন্ডিং)</option>
                                <option value="SUCCESS">💳 Paid / Success (পরিশোধিত)</option>
                                <option value="DELIVERED">✓ Delivered (ডেলিভারড)</option>
                                <option value="DELETE" className="text-red-600 font-bold">
                                  🗑 Delete (মুছে ফেলুন)
                                </option>
                              </select>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* 2. BOOKS SECTION */}
        {activeTab === 'books' && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Form */}
              <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-xs h-fit space-y-4">
                <div className="flex justify-between items-center border-b border-stone-100 pb-2">
                  <h4 className="font-bold font-serif-bn text-base text-stone-900 flex items-center gap-2">
                    <PlusCircle className="w-4 h-4 text-emerald-800" />
                    <span>{editBookId ? 'বইয়ের তথ্য এডিট করুন' : 'নতুন বই যোগ করুন'}</span>
                  </h4>
                  {editBookId && (
                    <button
                      onClick={resetBookForm}
                      type="button"
                      className="text-xs text-stone-500 hover:text-stone-800 underline cursor-pointer"
                    >
                      বাতিল
                    </button>
                  )}
                </div>

                <form onSubmit={handleSaveBook} className="space-y-3.5 text-xs">
                  <div>
                    <label className="block font-semibold mb-1 text-stone-700">বইয়ের নাম *</label>
                    <input
                      required
                      type="text"
                      value={bookTitle}
                      onChange={(e) => setBookTitle(e.target.value)}
                      placeholder="যেমন: চাঁদের পাহাড়"
                      className="w-full border border-stone-300 rounded-xl p-2.5 outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1 text-stone-700">লেখকের নাম *</label>
                    <input
                      required
                      type="text"
                      value={bookAuthor}
                      onChange={(e) => setBookAuthor(e.target.value)}
                      placeholder="যেমন: বিভূতিভূষণ বন্দ্যোপাধ্যায়"
                      className="w-full border border-stone-300 rounded-xl p-2.5 outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1 text-stone-700">ISBN নম্বর</label>
                    <input
                      type="text"
                      value={bookIsbn}
                      onChange={(e) => setBookIsbn(e.target.value)}
                      placeholder="যেমন: 978-81-912345-6-7"
                      className="w-full border border-stone-300 rounded-xl p-2.5 outline-none focus:border-emerald-700"
                    />
                  </div>

                  {/* Genre, Page Count, Publish Year */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold mb-1 text-stone-700">
                        বিভাগ (Genre)
                      </label>
                      <input
                        type="text"
                        value={bookGenre}
                        onChange={(e) => setBookGenre(e.target.value)}
                        placeholder="যেমন: সামাজিক উপন্যাস / থ্রিলার"
                        className="w-full border border-stone-300 rounded-xl p-2.5 outline-none focus:border-emerald-700"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1 text-stone-700">
                        পৃষ্ঠা সংখ্যা (Page Count)
                      </label>
                      <input
                        type="text"
                        value={bookPageCount}
                        onChange={(e) => setBookPageCount(e.target.value)}
                        placeholder="যেমন: ২৪০ পৃষ্ঠা"
                        className="w-full border border-stone-300 rounded-xl p-2.5 outline-none focus:border-emerald-700"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1 text-stone-700">
                      প্রথম প্রকাশ (Publish Year)
                    </label>
                    <input
                      type="text"
                      value={bookPublishYear}
                      onChange={(e) => setBookPublishYear(e.target.value)}
                      placeholder="যেমন: ২০২৬ (কলকাতা)"
                      className="w-full border border-stone-300 rounded-xl p-2.5 outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1 text-stone-700">
                      Book Status / Badge (বইয়ের স্ট্যাটাস / ব্যাজ)
                    </label>
                    <select
                      value={bookStatus}
                      onChange={(e) => setBookStatus(e.target.value as BookStatusValue)}
                      className="w-full border border-stone-300 rounded-xl p-2.5 outline-none focus:border-emerald-700 bg-white font-medium text-stone-800 cursor-pointer"
                    >
                      {BOOK_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Format Based Pricing */}
                  <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
                    <p className="font-bold text-stone-800 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-emerald-800" />
                      <span>ফরম্যাট ভিত্তিক মূল্য (না থাকলে ফাঁকা রাখুন = NA)</span>
                    </p>

                    {/* E-Book */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-medium text-[11px] text-stone-600">
                          E-Book MRP (₹)
                        </label>
                        <input
                          type="number"
                          value={priceEbook}
                          onChange={(e) => setPriceEbook(e.target.value)}
                          placeholder="NA (ফাঁকা)"
                          className="w-full border border-stone-300 rounded-xl p-2 outline-none focus:border-emerald-700 bg-white"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-[11px] text-stone-600">
                          E-Book অফার (₹)
                        </label>
                        <input
                          type="number"
                          value={discountEbook}
                          onChange={(e) => setDiscountEbook(e.target.value)}
                          placeholder="ছাড়ের দাম"
                          className="w-full border border-stone-300 rounded-xl p-2 outline-none focus:border-emerald-700 bg-white"
                        />
                      </div>
                    </div>

                    {/* Paperback */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-medium text-[11px] text-stone-600">
                          Paperback MRP (₹)
                        </label>
                        <input
                          type="number"
                          value={pricePaperback}
                          onChange={(e) => setPricePaperback(e.target.value)}
                          placeholder="যেমন: ৩৫০"
                          className="w-full border border-stone-300 rounded-xl p-2 outline-none focus:border-emerald-700 bg-white"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-[11px] text-stone-600">
                          Paperback অফার (₹)
                        </label>
                        <input
                          type="number"
                          value={discountPaperback}
                          onChange={(e) => setDiscountPaperback(e.target.value)}
                          placeholder="যেমন: ২১০"
                          className="w-full border border-stone-300 rounded-xl p-2 outline-none focus:border-emerald-700 bg-white"
                        />
                      </div>
                    </div>

                    {/* Hardcover */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-medium text-[11px] text-stone-600">
                          Hardcover MRP (₹)
                        </label>
                        <input
                          type="number"
                          value={priceHardcover}
                          onChange={(e) => setPriceHardcover(e.target.value)}
                          placeholder="NA (ফাঁকা)"
                          className="w-full border border-stone-300 rounded-xl p-2 outline-none focus:border-emerald-700 bg-white"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-[11px] text-stone-600">
                          Hardcover অফার (₹)
                        </label>
                        <input
                          type="number"
                          value={discountHardcover}
                          onChange={(e) => setDiscountHardcover(e.target.value)}
                          placeholder="ছাড়ের দাম"
                          className="w-full border border-stone-300 rounded-xl p-2 outline-none focus:border-emerald-700 bg-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Cover image upload */}
                  <div>
                    <label className="block font-semibold mb-1 text-stone-700">
                      কভার ছবি আপলোড করুন
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                      className="w-full border border-stone-300 rounded-xl p-2 text-stone-600 bg-stone-50"
                    />
                    <p className="text-[10px] text-stone-400 mt-1">
                      {existingCoverUrl
                        ? 'নতুন ছবি দিলে আপলোড হবে, ফাঁকা রাখলে পূর্বের ছবিটি বহাল থাকবে।'
                        : 'সরাসরি ডিভাইস থেকে ছবি বাছুন।'}
                    </p>
                  </div>

                  {/* Sales Page Banner upload (book-banners bucket -> sales_banner_url) */}
                  <div className="p-3 bg-emerald-50/50 rounded-2xl border border-emerald-200/70 space-y-2">
                    <label className="block font-semibold text-emerald-950">
                      বইয়ের সেলস পেজ ব্যানার (Sales Page Banner - 1920x600px)
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const file = e.target.files?.[0] || null;
                        setSalesBannerFile(file);
                        if (file) {
                          try {
                            const preview = await fileToCompressedDataUrl(file);
                            setSalesBannerPreview(preview);
                          } catch {
                            setSalesBannerPreview('');
                          }
                        } else {
                          setSalesBannerPreview(existingSalesBannerUrl);
                        }
                      }}
                      className="w-full border border-emerald-300 rounded-xl p-2 text-stone-700 bg-white"
                    />
                    {salesBannerPreview && (
                      <div className="relative w-full aspect-[16/5] rounded-xl overflow-hidden border border-stone-200 bg-stone-900">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={salesBannerPreview}
                          alt="সেলস পেজ ব্যানার প্রিভিউ"
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setSalesBannerFile(null);
                            setExistingSalesBannerUrl('');
                            setSalesBannerPreview('');
                          }}
                          className="absolute top-1.5 right-1.5 bg-stone-900/80 hover:bg-red-600 text-white text-[10px] font-semibold px-2 py-1 rounded-lg transition cursor-pointer"
                        >
                          সরান
                        </button>
                      </div>
                    )}
                    <p className="text-[10px] text-stone-500">
                      {existingSalesBannerUrl
                        ? 'বর্তমান ব্যানার যুক্ত আছে। পরিবর্তন করতে নতুন ছবি বাছুন (book-banners বাকেটে সেভ হবে)।'
                        : 'সেলস পেজের উপরের হিরো ব্যানারের জন্য 1920×600px ছবি আপলোড করুন (না দিলে এমেরাল্ড-গোল্ড ব্যানার দেখাবে)।'}
                    </p>
                  </div>

                  {/* Sample PDF upload */}
                  <div>
                    <label className="block font-semibold mb-1 text-stone-700">
                      স্যাম্পল/প্রিভিউ PDF আপলোড করুন
                    </label>
                    <input
                      type="file"
                      accept="application/pdf"
                      onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                      className="w-full border border-stone-300 rounded-xl p-2 text-stone-600 bg-stone-50"
                    />
                    <p className="text-[10px] text-stone-400 mt-1">
                      {existingPdfUrl
                        ? 'ইতিমধ্যে PDF যুক্ত আছে। পরিবর্তন করতে চাইলে নতুন ফাইল নির্বাচন করুন।'
                        : 'পাঠকদের পড়ার জন্য বইটির স্যাম্পল PDF ফাইল নির্বাচন করুন।'}
                    </p>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1 text-stone-700">
                      বইয়ের বর্ণনা / ব্লার্ব
                    </label>
                    <textarea
                      rows={3}
                      value={bookDesc}
                      onChange={(e) => setBookDesc(e.target.value)}
                      placeholder="বইয়ের বিষয়বস্তু সম্পর্কে দু-চার লাইন..."
                      className="w-full border border-stone-300 rounded-xl p-2.5 outline-none focus:border-emerald-700"
                    />
                  </div>

                  {/* Book-Specific Active Coupons Checkbox List (allowed_coupons) */}
                  <div className="p-3.5 bg-amber-50/50 rounded-2xl border border-amber-200/80 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="font-bold text-stone-800 flex items-center gap-1.5">
                        <TicketPercent className="w-3.5 h-3.5 text-emerald-800" />
                        <span>অনুমোদিত কুপন কোড (Allowed Coupons)</span>
                      </label>
                      <span className="text-[10px] font-semibold text-emerald-800">
                        নির্বাচিত: {selectedBookCoupons.length}
                      </span>
                    </div>

                    {coupons.filter((c) => c.is_active).length === 0 ? (
                      <p className="text-[11px] text-stone-500">
                        কোনো সক্রিয় কুপন নেই। প্রথমে &ldquo;Coupon Manager (কুপন)&rdquo; ট্যাব থেকে কুপন তৈরি করুন।
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                        {coupons
                          .filter((c) => c.is_active)
                          .map((c) => {
                            const upperCode = c.code.toUpperCase();
                            const isChecked = selectedBookCoupons.includes(upperCode);
                            const discountBadge =
                              c.discount_type === 'flat' || c.discount_type === 'fixed'
                                ? `₹${c.discount_value} ছাড়`
                                : `${c.discount_value}% ছাড়`;

                            return (
                              <label
                                key={c.id || c.code}
                                className={`flex items-center justify-between gap-2 p-2 rounded-xl border cursor-pointer transition ${
                                  isChecked
                                    ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                                    : 'bg-white border-stone-200 text-stone-700 hover:border-amber-300'
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => toggleBookCoupon(upperCode)}
                                    className="w-3.5 h-3.5 rounded border-stone-400 text-emerald-800 focus:ring-emerald-700 cursor-pointer shrink-0"
                                  />
                                  <span className="font-bold font-mono text-xs truncate">
                                    {upperCode}
                                  </span>
                                  {c.promoter_name && (
                                    <span className="text-[10px] text-stone-500 truncate">
                                      ({c.promoter_name})
                                    </span>
                                  )}
                                </span>
                                <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md shrink-0 tabular-nums">
                                  {discountBadge}
                                </span>
                              </label>
                            );
                          })}
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={savingBook}
                    className="w-full bg-emerald-800 hover:bg-emerald-900 text-white font-semibold py-3 rounded-xl transition shadow-md flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      {savingBook
                        ? 'সংরক্ষণ হচ্ছে...'
                        : editBookId
                        ? 'আপডেট সংরক্ষণ করুন'
                        : 'বইটি প্রকাশ করুন'}
                    </span>
                  </button>
                </form>
              </div>

              {/* Books List */}
              <div className="lg:col-span-2 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold font-serif-bn text-base text-stone-900">
                    বর্তমান লাইভ বইসমূহ ({books.length})
                  </h4>
                  <button
                    onClick={loadBooks}
                    type="button"
                    className="text-xs text-stone-500 hover:text-stone-800 underline flex items-center gap-1"
                  >
                    <RotateCw className="w-3 h-3" /> রিফ্রেশ
                  </button>
                </div>

                {booksLoading ? (
                  <p className="text-xs text-stone-400">বই লোড হচ্ছে...</p>
                ) : books.length === 0 ? (
                  <p className="text-xs text-stone-400">ক্যাটালগে কোনো বই নেই।</p>
                ) : (
                  <div className="space-y-3">
                    {books.map((b) => {
                      const formats = getBookFormats(b);
                      const ebookFmt = formats.find((f) => f.key === 'ebook');
                      const paperFmt = formats.find((f) => f.key === 'paperback');
                      const hardFmt = formats.find((f) => f.key === 'hardcover');

                      const ebookStr = ebookFmt?.isAvailable
                        ? `E-Book: ₹${ebookFmt.activePrice}`
                        : 'E-Book: NA';
                      const paperStr = paperFmt?.isAvailable
                        ? `Paperback: ₹${paperFmt.activePrice}`
                        : 'Paperback: NA';
                      const hardStr = hardFmt?.isAvailable
                        ? `Hardcover: ₹${hardFmt.activePrice}`
                        : 'Hardcover: NA';

                      return (
                        <div
                          key={b.id}
                          className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs flex items-center justify-between gap-4 hover:border-amber-200 transition"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-12 h-16 relative rounded-lg bg-stone-100 overflow-hidden shrink-0">
                              <Image
                                src={
                                  b.cover_image_url ||
                                  'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=150&q=80'
                                }
                                alt={b.title}
                                fill
                                className="object-cover"
                                referrerPolicy="no-referrer"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h5 className="font-bold font-serif-bn text-sm text-stone-900 truncate">
                                  {b.title}
                                </h5>
                                <BookStatusBadge status={b.book_status} size="sm" />
                              </div>
                              <p className="text-xs text-stone-500 mt-0.5">
                                {b.author}
                                {b.genre ? ` · ${b.genre}` : ''}
                                {b.page_count ? ` · ${b.page_count}` : ''}
                              </p>
                              <div className="flex flex-wrap gap-1.5 mt-1 text-[10px]">
                                <span className="bg-blue-50 text-blue-800 px-1.5 py-0.5 rounded font-medium border border-blue-100">
                                  {ebookStr}
                                </span>
                                <span className="bg-emerald-50 text-emerald-800 px-1.5 py-0.5 rounded font-medium border border-emerald-100">
                                  {paperStr}
                                </span>
                                <span className="bg-purple-50 text-purple-800 px-1.5 py-0.5 rounded font-medium border border-purple-100">
                                  {hardStr}
                                </span>
                                {b.sales_banner_url && (
                                  <span className="bg-amber-50 text-amber-800 px-1.5 py-0.5 rounded font-medium border border-amber-200">
                                    ব্যানার যুক্ত
                                  </span>
                                )}
                                {((Array.isArray(b.allowed_coupons) && b.allowed_coupons.length > 0) ||
                                  (Array.isArray(b.active_coupons) && b.active_coupons.length > 0)) && (
                                  <span className="bg-teal-50 text-teal-800 px-1.5 py-0.5 rounded font-medium border border-teal-200 font-mono">
                                    কুপন:{' '}
                                    {(
                                      (Array.isArray(b.allowed_coupons) && b.allowed_coupons.length > 0
                                        ? b.allowed_coupons
                                        : b.active_coupons) || []
                                    ).join(', ')}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <Link
                              href={
                                (b.title || '').includes('শিমলা')
                                  ? '/shimlay-sonkot'
                                  : (b.title || '').includes('ছাদ')
                                  ? '/chad'
                                  : `/book/${b.id}`
                              }
                              target="_blank"
                              className="text-xs bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 px-2.5 py-1.5 rounded-xl font-medium transition flex items-center gap-1"
                              title="সেলস পেজ দেখুন"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">পেজ</span>
                            </Link>
                            <button
                              onClick={() => startEditBook(b)}
                              type="button"
                              className="text-xs bg-stone-100 hover:bg-emerald-50 hover:text-emerald-800 text-stone-700 px-3 py-1.5 rounded-xl font-medium transition flex items-center gap-1 cursor-pointer"
                            >
                              <Edit className="w-3.5 h-3.5" />
                              <span>এডিট</span>
                            </button>
                            <button
                              onClick={() => handleDeleteBook(b.id)}
                              type="button"
                              className="text-xs text-red-600 hover:bg-red-50 p-2 rounded-xl font-medium transition cursor-pointer"
                              title="মুছে ফেলুন"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* 3. COUPON MANAGER SECTION */}
        {activeTab === 'coupons' && (
          <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-3xl border border-stone-200 shadow-xs">
              <div>
                <h3 className="text-lg font-bold font-serif-bn text-stone-900 flex items-center gap-2">
                  <TicketPercent className="w-5 h-5 text-emerald-800" />
                  <span>Coupon Manager (কুপন)</span>
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  প্রমোটার ও মার্কেটিং কুপন কোড তৈরি, সক্রিয়/নিষ্ক্রিয় ও পরিচালনা করুন
                </p>
              </div>
              <button
                onClick={loadCoupons}
                type="button"
                className="text-xs bg-white border border-stone-300 hover:bg-stone-50 px-3 py-2 rounded-xl font-medium flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
              >
                <RotateCw className={`w-3.5 h-3.5 ${couponsLoading ? 'animate-spin' : ''}`} />
                <span>রিফ্রেশ</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Add Coupon Form */}
              <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-xs h-fit space-y-4">
                <h4 className="font-bold font-serif-bn text-base text-stone-900 border-b border-stone-100 pb-2 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-emerald-800" />
                  <span>নতুন কুপন তৈরি করুন</span>
                </h4>

                <form onSubmit={handleAddCoupon} className="space-y-3.5 text-xs">
                  <div>
                    <label className="block font-semibold mb-1 text-stone-700">
                      Coupon Code (কুপন কোড) *
                    </label>
                    <input
                      required
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                      placeholder="যেমন: NILESH10"
                      className="w-full uppercase font-mono border border-stone-300 rounded-xl p-2.5 outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1 text-stone-700">
                      Promoter Name (প্রমোটারের নাম)
                    </label>
                    <input
                      type="text"
                      value={couponPromoter}
                      onChange={(e) => setCouponPromoter(e.target.value)}
                      placeholder="যেমন: নিলেশ / মার্কেটিং পার্টনার"
                      className="w-full border border-stone-300 rounded-xl p-2.5 outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1 text-stone-700">
                      Discount Type (ছাড়ের ধরন) *
                    </label>
                    <select
                      value={couponDiscountType}
                      onChange={(e) =>
                        setCouponDiscountType(e.target.value as 'percentage' | 'flat')
                      }
                      className="w-full border border-stone-300 rounded-xl p-2.5 outline-none focus:border-emerald-700 bg-white font-medium cursor-pointer"
                    >
                      <option value="percentage">Percentage — শতাংশ ছাড় (%)</option>
                      <option value="flat">Flat — নির্দিষ্ট টাকা ছাড় (₹)</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold mb-1 text-stone-700">
                        Discount Value ({couponDiscountType === 'flat' ? '₹' : '%'}) *
                      </label>
                      <input
                        required
                        type="number"
                        min="1"
                        value={couponValue}
                        onChange={(e) => setCouponValue(e.target.value)}
                        placeholder={couponDiscountType === 'flat' ? 'যেমন: 50' : 'যেমন: 10'}
                        className="w-full border border-stone-300 rounded-xl p-2.5 outline-none focus:border-emerald-700 tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1 text-stone-700">
                        ন্যূনতম অর্ডার (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={couponMin}
                        onChange={(e) => setCouponMin(e.target.value)}
                        placeholder="0"
                        className="w-full border border-stone-300 rounded-xl p-2.5 outline-none focus:border-emerald-700 tabular-nums"
                      />
                    </div>
                  </div>

                  {/* Active Toggle */}
                  <div className="flex items-center justify-between p-3 rounded-xl bg-stone-50 border border-stone-200">
                    <div>
                      <p className="font-semibold text-stone-800">Active Status (সক্রিয় রাখুন)</p>
                      <p className="text-[10px] text-stone-500">
                        {couponIsActive ? 'কুপনটি সাথে সাথে চালু থাকবে' : 'কুপনটি নিষ্ক্রিয় অবস্থায় তৈরি হবে'}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={couponIsActive}
                      onClick={() => setCouponIsActive((v) => !v)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition cursor-pointer ${
                        couponIsActive ? 'bg-emerald-700' : 'bg-stone-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition ${
                          couponIsActive ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={savingCoupon}
                    className="w-full bg-emerald-800 hover:bg-emerald-900 text-white font-semibold py-3 rounded-xl transition shadow-md cursor-pointer disabled:opacity-50"
                  >
                    {savingCoupon ? 'সংরক্ষণ হচ্ছে...' : 'কুপন সংরক্ষণ করুন'}
                  </button>
                </form>
              </div>

              {/* Coupons List */}
              <div className="lg:col-span-2 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold font-serif-bn text-base text-stone-900">
                    সকল কুপন কোড ({coupons.length})
                  </h4>
                  <span className="text-xs text-emerald-800 font-semibold">
                    সক্রিয়: {coupons.filter((c) => c.is_active).length}
                  </span>
                </div>

                {couponsLoading ? (
                  <p className="text-xs text-stone-400">কুপন তালিকা লোড হচ্ছে...</p>
                ) : coupons.length === 0 ? (
                  <div className="bg-white p-8 rounded-2xl border border-stone-200 text-center text-xs text-stone-500">
                    কোনো কুপন তৈরি করা নেই। বাম পাশের ফর্ম থেকে নতুন কুপন যোগ করুন।
                  </div>
                ) : (
                  <div className="space-y-3">
                    {coupons.map((c) => {
                      const isFlat = c.discount_type === 'flat' || c.discount_type === 'fixed';
                      return (
                        <div
                          key={c.id || c.code}
                          className={`bg-white p-4 rounded-2xl border shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                            c.is_active
                              ? 'border-stone-200 hover:border-emerald-200'
                              : 'border-stone-200/70 bg-stone-50/70 opacity-80'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold font-mono text-sm tracking-wider bg-stone-100 text-stone-900 px-3 py-1 rounded-lg border border-stone-200">
                                {c.code}
                              </span>
                              <span className="text-xs font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 px-2.5 py-0.5 rounded-lg tabular-nums">
                                {isFlat ? `₹${c.discount_value} ফ্ল্যাট ছাড়` : `${c.discount_value}% ছাড়`}
                              </span>
                              {c.promoter_name && (
                                <span className="text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200 px-2.5 py-0.5 rounded-lg">
                                  প্রমোটার: {c.promoter_name}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-stone-500 tabular-nums">
                              ধরন: {isFlat ? 'Flat (₹)' : 'Percentage (%)'} · ন্যূনতম অর্ডার: ₹
                              {c.min_order_value || 0} · স্ট্যাটাস:{' '}
                              <span
                                className={
                                  c.is_active
                                    ? 'text-emerald-700 font-semibold'
                                    : 'text-stone-500 font-semibold'
                                }
                              >
                                {c.is_active ? 'Active (সক্রিয়)' : 'Inactive (বন্ধ)'}
                              </span>
                            </p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={c.is_active}
                              onClick={() => handleToggleCouponActive(c)}
                              title={c.is_active ? 'নিষ্ক্রিয় করুন' : 'সক্রিয় করুন'}
                              className={`relative inline-flex h-6 w-11 items-center rounded-full transition cursor-pointer ${
                                c.is_active ? 'bg-emerald-700' : 'bg-stone-300'
                              }`}
                            >
                              <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition ${
                                  c.is_active ? 'translate-x-6' : 'translate-x-1'
                                }`}
                              />
                            </button>

                            <button
                              onClick={() => handleDeleteCoupon(c.id, c.code)}
                              type="button"
                              className="text-xs text-red-600 hover:bg-red-50 px-2.5 py-1.5 rounded-xl font-medium transition flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                              <span>মুছুন</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* 4. BANNERS SECTION — হোম পেজ ব্যানার (Banners) */}
        {activeTab === 'banners' && (
          <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-3xl border border-stone-200 shadow-xs">
              <div>
                <h3 className="text-lg font-bold font-serif-bn text-stone-900 flex items-center gap-2">
                  <ImageIcon className="w-5 h-5 text-emerald-800" />
                  <span>হোম পেজ ব্যানার (Banners)</span>
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  হোমপেজের হিরো স্লাইডারের জন্য সর্বোচ্চ ৩টি ব্যানার ছবি (ক্রম ১, ২, ৩) আপলোড ও নিয়ন্ত্রণ করুন
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1.5 rounded-xl font-semibold">
                  সক্রিয় ব্যানার: {banners.length} / 3
                </span>
                <button
                  onClick={loadBanners}
                  type="button"
                  className="text-xs bg-white border border-stone-300 hover:bg-stone-50 px-3 py-1.5 rounded-xl font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${bannersLoading ? 'animate-spin' : ''}`} />
                  <span>রিফ্রেশ</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Upload Banner Form */}
              <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-xs h-fit space-y-4">
                <div className="border-b border-stone-100 pb-2">
                  <h4 className="font-bold font-serif-bn text-base text-stone-900 flex items-center gap-2">
                    <PlusCircle className="w-4 h-4 text-emerald-800" />
                    <span>নতুন ব্যানার আপলোড / পরিবর্তন</span>
                  </h4>
                </div>

                <form onSubmit={handleSaveBanner} className="space-y-4 text-xs">
                  {/* Display Order (1, 2, or 3) */}
                  <div>
                    <label className="block font-semibold mb-1.5 text-stone-700">
                      প্রদর্শনের ক্রম (Display Order: 1, 2, 3) *
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {([1, 2, 3] as const).map((slot) => {
                        const occupied = banners.some((b) => Number(b.sort_order) === slot);
                        const selected = bannerSortOrder === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => setBannerSortOrder(slot)}
                            className={`py-2 px-2 rounded-xl border text-center transition cursor-pointer ${
                              selected
                                ? 'border-emerald-800 bg-emerald-50 text-emerald-950 font-bold ring-1 ring-emerald-800'
                                : 'border-stone-200 bg-white text-stone-700 hover:border-emerald-500'
                            }`}
                          >
                            <div className="text-xs font-bold">ব্যানার #{slot}</div>
                            <div className="text-[10px] text-stone-500 mt-0.5">
                              {occupied ? 'প্রতিস্থাপন হবে' : 'খালি স্লট'}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Image File Upload */}
                  <div>
                    <label className="block font-semibold mb-1.5 text-stone-700">
                      ব্যানার ছবি আপলোড করুন *
                    </label>
                    <div className="border-2 border-dashed border-stone-300 rounded-2xl p-5 text-center bg-stone-50 hover:bg-stone-100 transition cursor-pointer relative">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleBannerFileChange(e.target.files?.[0] || null)}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      />
                      <div className="flex flex-col items-center justify-center gap-1.5 text-stone-600">
                        <UploadCloud className="w-7 h-7 text-emerald-800" />
                        <span className="text-xs font-semibold text-stone-800 break-all">
                          {bannerImageFile
                            ? bannerImageFile.name
                            : 'কম্পিউটার বা মোবাইল থেকে ব্যানার ছবি বাছুন'}
                        </span>
                        <span className="text-[11px] text-stone-400">
                          JPG, PNG বা WebP (প্রশস্ত ব্যানার ছবি উত্তম)
                        </span>
                      </div>
                    </div>

                    {bannerPreviewUrl && (
                      <div className="mt-3 rounded-2xl overflow-hidden border border-stone-300 bg-stone-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={bannerPreviewUrl}
                          alt="ব্যানার প্রিভিউ"
                          className="w-full h-auto max-h-44 object-contain block mx-auto"
                        />
                      </div>
                    )}
                  </div>

                  {/* Optional Click Link */}
                  <div>
                    <label className="block font-semibold mb-1.5 text-stone-700">
                      ক্লিক লিঙ্ক (Optional Link URL)
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={bannerLinkUrl}
                        onChange={(e) => setBannerLinkUrl(e.target.value)}
                        placeholder="যেমন: /shimlay-sonkot বা /chad (ঐচ্ছিক)"
                        className="w-full border border-stone-300 rounded-xl p-2.5 pl-8 outline-none focus:border-emerald-700 bg-white"
                      />
                      <Link2 className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-3" />
                    </div>
                    <p className="text-[10px] text-stone-400 mt-1">
                      ফাঁকা রাখলে ব্যানারটি শুধু ছবি হিসেবে দেখাবে; লিঙ্ক দিলে ক্লিক করলে সেই পেজে যাবে।
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={savingBanner || !bannerImageFile}
                    className="w-full bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition shadow-md cursor-pointer flex items-center justify-center gap-2"
                  >
                    {savingBanner ? (
                      <>
                        <RotateCw className="w-4 h-4 animate-spin" />
                        <span>আপলোড হচ্ছে...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>ব্যানার #{bannerSortOrder} সংরক্ষণ করুন</span>
                      </>
                    )}
                  </button>
                </form>
              </div>

              {/* Active Banners List */}
              <div className="lg:col-span-2 space-y-4">
                <h4 className="font-bold font-serif-bn text-base text-stone-900">
                  সক্রিয় হোম পেজ ব্যানারসমূহ ({banners.length}/3)
                </h4>

                {bannersLoading ? (
                  <p className="text-xs text-stone-400">ব্যানার লোড হচ্ছে...</p>
                ) : banners.length === 0 ? (
                  <div className="bg-white p-8 rounded-3xl border border-stone-200 text-center space-y-1.5">
                    <p className="text-sm font-semibold text-stone-700">
                      এখনও কোনো ব্যানার আপলোড করা হয়নি
                    </p>
                    <p className="text-xs text-stone-500">
                      বামের ফর্ম থেকে ব্যানার #১, #২ বা #৩ আপলোড করুন। আপলোড না করা পর্যন্ত হোমপেজে ডিফল্ট ফলব্যাক ব্যানার দেখাবে।
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {banners.map((slide) => (
                      <div
                        key={slide.id}
                        className="bg-white rounded-2xl border border-stone-200 shadow-2xs overflow-hidden flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 hover:border-emerald-300 transition"
                      >
                        {/* Thumbnail Preview */}
                        <div className="relative w-full sm:w-56 h-32 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0 flex items-center justify-center">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={slide.image_url}
                            alt={`ব্যানার #${slide.sort_order}`}
                            className="w-full h-full object-contain"
                            referrerPolicy="no-referrer"
                          />
                          <span className="absolute top-2 left-2 bg-emerald-800 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow-xs">
                            ক্রম #{slide.sort_order}
                          </span>
                        </div>

                        {/* Metadata */}
                        <div className="flex-1 min-w-0 space-y-1.5 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-stone-900 font-serif-bn text-sm">
                              হোম পেজ ব্যানার #{slide.sort_order}
                            </span>
                            <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full">
                              সক্রিয়
                            </span>
                          </div>
                          <div className="text-stone-500 flex items-center gap-1.5 truncate">
                            <Link2 className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                            <span className="truncate">
                              {slide.link_url ? (
                                <strong className="text-emerald-900 font-medium">
                                  {slide.link_url}
                                </strong>
                              ) : (
                                'কোনো ক্লিক লিঙ্ক নেই'
                              )}
                            </span>
                          </div>
                        </div>

                        {/* Delete Button */}
                        <div className="flex items-center justify-end shrink-0">
                          <button
                            onClick={() => handleDeleteBanner(slide)}
                            type="button"
                            className="text-xs text-red-600 hover:bg-red-50 border border-red-200 px-3.5 py-2 rounded-xl font-semibold transition cursor-pointer flex items-center gap-1.5"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>মুছে ফেলুন</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* 5. AUTHOR SUPPORT (পাণ্ডুলিপি) SECTION */}
        {activeTab === 'author-support' && (
          <section className="space-y-6">
            {/* Header & Refresh */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold font-serif-bn text-stone-900">
                  Author Support (পাণ্ডুলিপি) — মূল্যায়ন ও প্রকাশনা তালিকা
                </h3>
                <p className="text-xs text-stone-500">
                  জমাকৃত সকল পাণ্ডুলিপি, ₹৫০০ মূল্যায়ন ফি, ৯০ দিনের রিফান্ড সময়সীমা ও রিভিউ স্ট্যাটাস
                </p>
              </div>

              <button
                onClick={loadAuthorSubmissions}
                type="button"
                className="text-xs bg-white border border-stone-300 hover:bg-stone-50 px-3.5 py-2 rounded-xl font-medium flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
              >
                <RotateCw
                  className={`w-3.5 h-3.5 ${submissionsLoading ? 'animate-spin' : ''}`}
                />
                <span>রিফ্রেশ</span>
              </button>
            </div>

            {/* Top 3 Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-3xl border border-stone-200 p-5 shadow-2xs flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-stone-500">
                    মোট জমা পড়া পাণ্ডুলিপি
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold font-serif-bn text-stone-900 mt-1 tabular-nums">
                    {authorSubmissions.length}
                  </p>
                  <p className="text-[11px] text-stone-500 mt-1">
                    Paid: <strong className="text-emerald-700">{paidSubmissionsCount}</strong> ·
                    Pending: <strong className="text-amber-700">{pendingSubmissionsCount}</strong>
                  </p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-emerald-200/80 p-5 shadow-2xs flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-stone-500">
                    মোট সংগৃহীত ইভ্যালুয়েশন ফি
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold font-serif-bn text-emerald-900 mt-1 tabular-nums">
                    ₹{totalCollectedFee.toLocaleString('en-IN')}
                  </p>
                  <p className="text-[11px] text-emerald-700 mt-1">
                    পরিশোধিত (Paid) {paidSubmissionsCount} টি × ₹{AUTHOR_EVALUATION_FEE}
                  </p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-emerald-100 border border-emerald-300 text-emerald-900 flex items-center justify-center shrink-0">
                  <IndianRupee className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-amber-200/90 p-5 shadow-2xs flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-stone-500">
                    রিফান্ড রিজার্ভ বাফার (২০%)
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold font-serif-bn text-amber-900 mt-1 tabular-nums">
                    ₹{refundReserveBuffer.toLocaleString('en-IN')}
                  </p>
                  <p className="text-[11px] text-amber-700 mt-1">
                    ৯০ দিনের রিফান্ড গ্যারান্টি সুরক্ষা তহবিল
                  </p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
              </div>
            </div>

            {submissionsError && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-2xl text-xs font-medium flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{submissionsError}</span>
              </div>
            )}

            {/* Filter Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { key: 'All', label: `All (${authorSubmissions.length})` },
                    { key: 'Paid', label: `Paid (${paidSubmissionsCount})` },
                    { key: 'Pending', label: `Pending (${pendingSubmissionsCount})` },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSubmissionFilter(item.key)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      submissionFilter === item.key
                        ? 'bg-emerald-800 text-white border-emerald-800 shadow-2xs'
                        : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {urgentSubmissionsCount > 0 && (
                <div className="inline-flex items-center gap-1.5 bg-red-100 text-red-800 border border-red-300 px-3 py-1.5 rounded-xl text-xs font-bold">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {urgentSubmissionsCount} টি পাণ্ডুলিপিতে 75+ Days Alert রয়েছে
                  </span>
                </div>
              )}
            </div>

            {/* Submissions Table */}
            <div className="bg-white rounded-3xl border border-stone-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-stone-50 text-stone-600 border-b border-stone-200 uppercase font-semibold">
                    <tr>
                      <th className="p-3.5 whitespace-nowrap">Submission ID</th>
                      <th className="p-3.5">Author Details</th>
                      <th className="p-3.5">Manuscript</th>
                      <th className="p-3.5 whitespace-nowrap">Payment Status</th>
                      <th className="p-3.5 whitespace-nowrap">Date &amp; Days Left</th>
                      <th className="p-3.5 whitespace-nowrap">File</th>
                      <th className="p-3.5 whitespace-nowrap">Review Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-stone-700">
                    {submissionsLoading ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-stone-400">
                          পাণ্ডুলিপির তথ্য লোড হচ্ছে...
                        </td>
                      </tr>
                    ) : filteredSubmissions.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-stone-400">
                          এই ফিল্টারে কোনো পাণ্ডুলিপি পাওয়া যায়নি।
                        </td>
                      </tr>
                    ) : (
                      filteredSubmissions.map((sub) => {
                        const paid = isPaidSubmission(sub);
                        const { daysElapsed, daysRemaining, isUrgent75Alert } =
                          getSubmissionDaysInfo(sub);
                        const dateStr = sub.created_at
                          ? new Date(sub.created_at).toLocaleDateString('bn-BD', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '—';
                        const currentReviewStatus = (sub.review_status || 'New').trim();
                        const cleanWhatsapp = (sub.whatsapp || '').replace(/\D/g, '');

                        return (
                          <tr
                            key={sub.id}
                            className={
                              isUrgent75Alert
                                ? 'bg-red-50/90 hover:bg-red-100/70 transition border-l-4 border-l-red-600'
                                : 'hover:bg-amber-50/30 transition'
                            }
                          >
                            {/* Submission ID */}
                            <td className="p-3.5 whitespace-nowrap align-top space-y-1.5">
                              <div className="font-mono font-bold text-emerald-950 text-xs bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg inline-block">
                                {sub.submission_code}
                              </div>
                              {isUrgent75Alert && (
                                <div>
                                  <span className="inline-flex items-center gap-1 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-2xs">
                                    <AlertTriangle className="w-3 h-3 shrink-0" />
                                    <span>75+ Days Alert</span>
                                  </span>
                                </div>
                              )}
                            </td>

                            {/* Author Details */}
                            <td className="p-3.5 align-top space-y-1 min-w-[180px]">
                              <div className="font-bold text-stone-900 text-xs">
                                {sub.author_name}
                              </div>
                              {sub.whatsapp && (
                                <div className="flex items-center gap-2">
                                  <a
                                    href={`tel:${sub.whatsapp}`}
                                    className="text-emerald-700 hover:underline font-semibold inline-flex items-center gap-1"
                                  >
                                    <Phone className="w-3 h-3 shrink-0" />
                                    <span>{sub.whatsapp}</span>
                                  </a>
                                  {cleanWhatsapp && (
                                    <a
                                      href={`https://wa.me/91${cleanWhatsapp.slice(-10)}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-emerald-600 hover:text-emerald-800"
                                      title="WhatsApp এ বার্তা পাঠান"
                                    >
                                      <MessageCircle className="w-3.5 h-3.5" />
                                    </a>
                                  )}
                                </div>
                              )}
                              {sub.email && (
                                <a
                                  href={`mailto:${sub.email}`}
                                  className="text-stone-500 hover:text-emerald-800 inline-flex items-center gap-1 break-all text-[11px]"
                                >
                                  <Mail className="w-3 h-3 shrink-0" />
                                  <span>{sub.email}</span>
                                </a>
                              )}
                            </td>

                            {/* Manuscript */}
                            <td className="p-3.5 align-top space-y-1.5 min-w-[180px]">
                              <div className="font-bold font-serif-bn text-stone-900 text-sm leading-snug">
                                {sub.manuscript_title}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="inline-block bg-amber-50 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-md text-[11px] font-semibold">
                                  {sub.genre || 'অন্যান্য'}
                                </span>
                                {sub.page_or_word_count && (
                                  <span className="text-[11px] text-stone-500">
                                    {sub.page_or_word_count}
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Payment Status & Transaction ID */}
                            <td className="p-3.5 align-top whitespace-nowrap space-y-1.5">
                              <div className="flex items-center gap-1.5">
                                <select
                                  aria-label="Payment Status"
                                  value={paid ? 'Paid' : 'Pending'}
                                  disabled={updatingSubmissionId === sub.id}
                                  onChange={(e) =>
                                    handlePaymentStatusChange(
                                      sub,
                                      e.target.value === 'Paid' ? 'Paid' : 'Pending'
                                    )
                                  }
                                  className={`text-[11px] font-bold rounded-xl px-2.5 py-1 border outline-none cursor-pointer transition shadow-2xs disabled:opacity-60 ${
                                    paid
                                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                      : 'bg-amber-100 text-amber-800 border-amber-300'
                                  }`}
                                >
                                  <option value="Pending">Pending</option>
                                  <option value="Paid">Paid</option>
                                </select>

                                {!paid && (
                                  <button
                                    type="button"
                                    disabled={updatingSubmissionId === sub.id}
                                    onClick={() => handlePaymentStatusChange(sub, 'Paid')}
                                    title="সরাসরি UPI / ম্যানুয়াল পেমেন্ট Paid হিসেবে চিহ্নিত করুন"
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold transition shadow-2xs cursor-pointer disabled:opacity-50"
                                  >
                                    <Check className="w-3 h-3 shrink-0" />
                                    <span>Mark as Paid</span>
                                  </button>
                                )}
                              </div>
                              <div className="text-[11px] text-stone-500 font-mono">
                                {sub.transaction_id ? (
                                  <span title={sub.transaction_id}>
                                    TX: {sub.transaction_id}
                                  </span>
                                ) : (
                                  <span className="text-stone-400">TX: —</span>
                                )}
                              </div>
                            </td>

                            {/* Submission Date & Days Remaining */}
                            <td className="p-3.5 align-top whitespace-nowrap space-y-1">
                              <div className="font-medium text-stone-800">{dateStr}</div>
                              <div className="flex items-center gap-1 text-[11px]">
                                <Clock
                                  className={`w-3 h-3 shrink-0 ${
                                    isUrgent75Alert ||
                                    (daysRemaining !== null && daysRemaining <= 15)
                                      ? 'text-red-600'
                                      : 'text-stone-400'
                                  }`}
                                />
                                {daysRemaining === null ? (
                                  <span className="text-stone-400">—</span>
                                ) : daysRemaining <= 0 ? (
                                  <span className="font-bold text-red-700">
                                    সময় শেষ ({Math.abs(daysRemaining)} দিন অতিক্রান্ত)
                                  </span>
                                ) : (
                                  <span
                                    className={
                                      daysRemaining <= 15
                                        ? 'font-bold text-red-700'
                                        : 'font-semibold text-emerald-800'
                                    }
                                  >
                                    {daysRemaining} দিন বাকি
                                  </span>
                                )}
                              </div>
                              {daysElapsed > 0 && (
                                <div className="text-[10px] text-stone-400">
                                  জমা হওয়ার {daysElapsed} দিন অতিক্রান্ত
                                </div>
                              )}
                            </td>

                            {/* Download Button */}
                            <td className="p-3.5 align-top whitespace-nowrap">
                              {sub.file_url ? (
                                <a
                                  href={sub.file_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download
                                  className="inline-flex items-center gap-1.5 bg-emerald-800 hover:bg-emerald-900 text-white font-semibold px-3 py-2 rounded-xl transition shadow-2xs text-xs"
                                >
                                  <Download className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                                  <span>Download .DOCX</span>
                                </a>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-stone-400 bg-stone-100 border border-stone-200 px-2.5 py-1.5 rounded-xl text-[11px]">
                                  ফাইল নেই
                                </span>
                              )}
                            </td>

                            {/* Status Dropdown & Delete Button */}
                            <td className="p-3.5 align-top whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <select
                                  value={currentReviewStatus}
                                  disabled={updatingSubmissionId === sub.id}
                                  onChange={(e) =>
                                    handleReviewStatusChange(sub.id, e.target.value)
                                  }
                                  className={`text-xs font-semibold rounded-xl px-2.5 py-2 border outline-none cursor-pointer transition shadow-2xs disabled:opacity-60 ${
                                    currentReviewStatus === 'Selected for 30-Day Promo'
                                      ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                                      : currentReviewStatus === 'Feedback Report Sent'
                                      ? 'bg-sky-50 text-sky-900 border-sky-300'
                                      : currentReviewStatus === 'Rejected / Refunded'
                                      ? 'bg-red-50 text-red-800 border-red-300'
                                      : currentReviewStatus === 'Under Review'
                                      ? 'bg-amber-50 text-amber-900 border-amber-300'
                                      : 'bg-white text-stone-800 border-stone-300'
                                  }`}
                                >
                                  {AUTHOR_REVIEW_STATUS_OPTIONS.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>

                                <button
                                  type="button"
                                  disabled={updatingSubmissionId === sub.id}
                                  onClick={() => handleDeleteSubmission(sub)}
                                  title="এন্ট্রি ডিলিট করুন"
                                  aria-label={`Delete ${sub.submission_code}`}
                                  className="inline-flex items-center gap-1 bg-red-600 hover:bg-red-700 text-white font-semibold px-2.5 py-2 rounded-xl transition shadow-2xs text-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* 6. JOB APPLICATIONS SECTION */}
        {activeTab === 'job-applications' && (
          <section className="space-y-5">
            {/* Floating / Inline Confirmation Toast */}
            {jobToast && (
              <div
                role="status"
                aria-live="polite"
                className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-2xl shadow-xl border text-xs font-semibold flex items-center gap-2.5 ${
                  jobToast.type === 'success'
                    ? 'bg-emerald-900 text-white border-emerald-700'
                    : 'bg-red-700 text-white border-red-500'
                }`}
              >
                {jobToast.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-200 shrink-0" />
                )}
                <span>{jobToast.message}</span>
              </div>
            )}

            {/* Header & Search / Refresh Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold font-serif-bn text-stone-900">
                  Job Applications — রিমোট ডিজিটাল অ্যাসিস্ট্যান্ট আবেদনসমূহ
                </h3>
                <p className="text-xs text-stone-500">
                  মোট {jobApplications.length} টি আবেদন · Pending: {pendingJobApplicationsCount} টি · Driver Number ৪, ৫, ৬, ৮ সবুজ ব্যাজে হাইলাইট করা হয়েছে
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="নাম বা শহর দিয়ে খুঁজুন..."
                    value={jobSearch}
                    onChange={(e) => setJobSearch(e.target.value)}
                    className="text-xs border border-stone-300 rounded-xl px-3 py-2 pl-8 focus:border-emerald-700 outline-none bg-white w-56"
                  />
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2.5" />
                </div>

                <button
                  onClick={loadJobApplications}
                  type="button"
                  className="text-xs bg-white border border-stone-300 hover:bg-stone-50 px-3.5 py-2 rounded-xl font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCw
                    className={`w-3.5 h-3.5 ${jobsLoading ? 'animate-spin' : ''}`}
                  />
                  <span>রিফ্রেশ</span>
                </button>
              </div>
            </div>

            {/* Status Filter Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              {(['All', ...JOB_STATUS_OPTIONS] as const).map((statusKey) => {
                const count =
                  statusKey === 'All'
                    ? jobApplications.length
                    : jobApplications.filter(
                        (a) => normalizeJobStatus(a.status) === statusKey
                      ).length;
                return (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => setJobStatusFilter(statusKey)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer tabular-nums ${
                      jobStatusFilter === statusKey
                        ? 'bg-emerald-800 text-white border-emerald-800 shadow-2xs'
                        : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    {statusKey} ({count})
                  </button>
                );
              })}
            </div>

            {jobsError && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-2xl text-xs font-medium flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{jobsError}</span>
              </div>
            )}

            {/* Responsive Applications Table */}
            <div className="bg-white rounded-3xl border border-stone-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-stone-50 text-stone-600 border-b border-stone-200 uppercase font-semibold">
                    <tr>
                      <th className="p-3.5 whitespace-nowrap">Applied Date</th>
                      <th className="p-3.5">Full Name</th>
                      <th className="p-3.5 whitespace-nowrap">WhatsApp</th>
                      <th className="p-3.5 whitespace-nowrap">DOB &amp; Driver No.</th>
                      <th className="p-3.5">City &amp; Preferred Slot</th>
                      <th className="p-3.5">Experience</th>
                      <th className="p-3.5 whitespace-nowrap">Status &amp; Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-stone-700">
                    {jobsLoading ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-stone-400">
                          আবেদনসমূহ লোড হচ্ছে...
                        </td>
                      </tr>
                    ) : filteredJobApplications.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-stone-400">
                          এই ফিল্টার বা সার্চে কোনো আবেদন পাওয়া যায়নি।
                        </td>
                      </tr>
                    ) : (
                      filteredJobApplications.map((app) => {
                        const currentStatus = normalizeJobStatus(app.status);
                        const driverNum = calculateNumerologyDriverNumber(app.dob);
                        const isHighlightedDriver =
                          driverNum !== null && HIGHLIGHTED_DRIVER_NUMBERS.has(driverNum);
                        const cleanWhatsapp = (app.whatsapp_number || '').replace(/\D/g, '');
                        const waNumber = cleanWhatsapp.slice(-10);

                        return (
                          <tr key={app.id} className="hover:bg-amber-50/30 transition">
                            {/* Applied Date */}
                            <td className="p-3.5 align-top whitespace-nowrap font-medium text-stone-700 tabular-nums">
                              {formatAppliedDateEn(app.created_at)}
                            </td>

                            {/* Full Name */}
                            <td className="p-3.5 align-top min-w-[150px]">
                              <div className="font-bold text-stone-900 text-xs sm:text-sm">
                                {app.full_name}
                              </div>
                            </td>

                            {/* WhatsApp Number & Green Clickable Button */}
                            <td className="p-3.5 align-top whitespace-nowrap space-y-1.5">
                              <div className="font-mono font-semibold text-stone-800 tabular-nums">
                                {app.whatsapp_number || '—'}
                              </div>
                              {waNumber && (
                                <a
                                  href={`https://wa.me/91${waNumber}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-2.5 py-1.5 rounded-xl transition shadow-2xs text-[11px]"
                                >
                                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>WhatsApp</span>
                                </a>
                              )}
                            </td>

                            {/* DOB & Numerology Driver Number */}
                            <td className="p-3.5 align-top whitespace-nowrap space-y-1.5">
                              <div className="inline-flex items-center gap-1.5 text-stone-800 font-medium tabular-nums">
                                <Calendar className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                                <span>{app.dob || '—'}</span>
                              </div>
                              <div>
                                {driverNum !== null ? (
                                  <span
                                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border tabular-nums ${
                                      isHighlightedDriver
                                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                        : 'bg-stone-100 text-stone-700 border-stone-200'
                                    }`}
                                  >
                                    <span>Driver: {driverNum}</span>
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-stone-400">
                                    Driver: —
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* City & Preferred Slot */}
                            <td className="p-3.5 align-top min-w-[160px] space-y-1">
                              <div className="inline-flex items-start gap-1 font-semibold text-stone-800">
                                <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                                <span>{app.city || '—'}</span>
                              </div>
                              <div className="inline-flex items-center gap-1 text-[11px] text-stone-600 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-lg">
                                <Clock className="w-3 h-3 text-amber-800 shrink-0" />
                                <span>{app.preferred_slot || '—'}</span>
                              </div>
                            </td>

                            {/* Experience */}
                            <td className="p-3.5 align-top max-w-xs min-w-[180px]">
                              {app.experience && app.experience.trim() ? (
                                <p className="text-stone-700 leading-relaxed whitespace-pre-wrap">
                                  {app.experience}
                                </p>
                              ) : (
                                <span className="text-stone-400 italic">
                                  অভিজ্ঞতা উল্লেখ নেই
                                </span>
                              )}
                            </td>

                            {/* Status Dropdown & Delete Button */}
                            <td className="p-3.5 align-top whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <select
                                  aria-label={`Status for ${app.full_name}`}
                                  value={currentStatus}
                                  disabled={updatingJobId === app.id}
                                  onChange={(e) =>
                                    handleJobStatusChange(
                                      app.id,
                                      app.full_name,
                                      e.target.value as JobStatusOption
                                    )
                                  }
                                  className={`text-xs font-semibold rounded-xl px-2.5 py-2 border outline-none cursor-pointer transition shadow-2xs disabled:opacity-60 ${
                                    currentStatus === 'Shortlisted'
                                      ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                                      : currentStatus === 'Trial'
                                      ? 'bg-sky-50 text-sky-900 border-sky-300'
                                      : currentStatus === 'Rejected'
                                      ? 'bg-red-50 text-red-800 border-red-300'
                                      : 'bg-amber-50 text-amber-900 border-amber-300'
                                  }`}
                                >
                                  {JOB_STATUS_OPTIONS.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>

                                <button
                                  type="button"
                                  disabled={updatingJobId === app.id}
                                  onClick={() => handleDeleteJobApplication(app)}
                                  title="আবেদন ডিলিট করুন"
                                  aria-label={`Delete ${app.full_name}`}
                                  className="inline-flex items-center gap-1 bg-red-600 hover:bg-red-700 text-white font-semibold px-2.5 py-2 rounded-xl transition shadow-2xs text-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* 7. CAMPAIGN & TEAM SECTION */}
        {activeTab === 'campaign-team' && <CampaignTeamTab books={books} />}
      </main>
    </div>
  );
}
