'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowDown,
  Clock,
  Laptop,
  IndianRupee,
  Award,
  CheckCircle2,
  AlertCircle,
  User,
  Phone,
  Calendar,
  MapPin,
  Briefcase,
  Send,
  ClipboardList,
  ShieldCheck,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { PolicyModal, PolicyType } from '@/components/PolicyModal';
import { supabase } from '@/lib/supabase';

const PREFERRED_TIME_SLOTS = [
  'সকাল (Morning)',
  'দুপুর (Afternoon)',
  'সন্ধ্যা (Evening)',
  'রাত (Night)',
] as const;

const HIGHLIGHT_CARDS = [
  {
    label: 'কাজের সময়',
    value: 'দৈনিক ১ – ১.৫ ঘণ্টা (ফ্লেক্সিবল টাইম)',
    icon: Clock,
  },
  {
    label: 'কাজের ধরন',
    value: '১০০% রিমোট (বাড়িতে বসে)',
    icon: Laptop,
  },
  {
    label: 'পেমেন্ট',
    value: '₹২,০০০ – ₹৩,০০০/মাস (ফিক্সড) + প্রতি কনভার্শনে ইনসেনটিভ',
    icon: IndianRupee,
  },
  {
    label: 'সিলেকশন',
    value: '৭ দিনের পেইড ট্রায়াল পিরিয়ড',
    icon: Award,
  },
] as const;

const RESPONSIBILITIES = [
  'আমাদের দেওয়া নির্দেশনা ও টুল ব্যবহার করে বই বা প্রোজেক্টের জন্য ডিজিটাল পোস্টার তৈরি করা।',
  'রেডিমেড কনটেন্ট ও পোস্টার প্রতিদিন নির্দিষ্ট কিছু ফেসবুক গ্রুপে নিয়ম মেনে পোস্ট করা।',
  'প্রতিদিন ১০ জন সম্ভাব্য লেখক বা ক্লায়েন্টকে দেওয়া ফরম্যাট অনুযায়ী মেসেজ পাঠানো এবং প্রাথমিক ফলো-আপ করা।',
] as const;

const REQUIREMENTS = [
  'নিজস্ব স্মার্টফোন বা ল্যাপটপ এবং স্থিতিশীল ইন্টারনেট কানেকশন থাকতে হবে।',
  'ফেসবুক গ্রুপ ও মেসেঞ্জার ব্যবহারে সাবলীল হতে হবে।',
  'বাংলা ও ইংরেজি টাইপিংয়ে দক্ষতা থাকতে হবে।',
  'সোশ্যাল মিডিয়া বা বেসিক ডিজিটাল টুল ব্যবহারের ধারণা থাকলে অগ্রাধিকার দেওয়া হবে।',
] as const;

export default function CareersClient() {
  const [fullName, setFullName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [dob, setDob] = useState('');
  const [city, setCity] = useState('');
  const [preferredSlot, setPreferredSlot] = useState<string>('');
  const [experience, setExperience] = useState('');
  const [deviceConfirmed, setDeviceConfirmed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const [activePolicy, setActivePolicy] = useState<PolicyType>(null);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmittedSuccess(false);

    const trimmedName = fullName.trim();
    const cleanWhatsapp = whatsappNumber.replace(/\D/g, '');
    const trimmedCity = city.trim();

    if (!trimmedName) {
      setFormError('অনুগ্রহ করে আপনার পুরো নাম লিখুন।');
      return;
    }

    if (cleanWhatsapp.length !== 10) {
      setFormError('অনুগ্রহ করে সঠিক ১০ সংখ্যার হোয়াটসঅ্যাপ নম্বর দিন।');
      return;
    }

    if (!dob) {
      setFormError('অনুগ্রহ করে আপনার জন্মতারিখ নির্বাচন করুন।');
      return;
    }

    if (!trimmedCity) {
      setFormError('অনুগ্রহ করে আপনার বর্তমান ঠিকানা বা শহরের নাম লিখুন।');
      return;
    }

    if (!preferredSlot) {
      setFormError('অনুগ্রহ করে দিনে কাজ করার সুবিধাজনক সময় নির্বাচন করুন।');
      return;
    }

    if (!deviceConfirmed) {
      setFormError('আবেদন জমা দেওয়ার আগে প্রয়োজনীয় সম্মতি বক্সে টিক দিন।');
      return;
    }

    setSubmitting(true);

    try {
      // Check for duplicate WhatsApp submission
      const { data: existing, error: lookupError } = await supabase
        .from('job_applications')
        .select('id')
        .eq('whatsapp_number', cleanWhatsapp)
        .maybeSingle();

      if (!lookupError && existing) {
        setFormError(
          'এই হোয়াটসঅ্যাপ নম্বরটি দিয়ে ইতিমধ্যে একটি আবেদন জমা দেওয়া হয়েছে।'
        );
        setSubmitting(false);
        return;
      }

      const { error: insertError } = await supabase.from('job_applications').insert({
        full_name: trimmedName,
        whatsapp_number: cleanWhatsapp,
        dob,
        city: trimmedCity,
        preferred_slot: preferredSlot,
        experience: experience.trim() || null,
      });

      if (insertError) {
        const msg = insertError.message?.toLowerCase() || '';
        if (
          insertError.code === '23505' ||
          msg.includes('duplicate') ||
          msg.includes('unique')
        ) {
          throw new Error(
            'এই হোয়াটসঅ্যাপ নম্বরটি দিয়ে ইতিমধ্যে একটি আবেদন জমা দেওয়া হয়েছে।'
          );
        }
        throw new Error(
          insertError.message ||
            'আবেদন জমা দিতে সমস্যা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
        );
      }

      setSubmittedSuccess(true);
      setFullName('');
      setWhatsappNumber('');
      setDob('');
      setCity('');
      setPreferredSlot('');
      setExperience('');
      setDeviceConfirmed(false);
    } catch (err: any) {
      setFormError(
        err?.message ||
          'আবেদন জমা দিতে সমস্যা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-amber-50/30 text-stone-900">
      <Navbar
        cartCount={cartCount}
        onOpenCart={() => {
          window.location.href = '/';
        }}
        activePath="/careers"
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 flex-1 w-full space-y-8 sm:space-y-10">
        {/* Top Breadcrumb */}
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-stone-600 hover:text-emerald-800 transition min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>হোমপেজে ফিরে যান</span>
          </Link>
          <span className="text-xs text-stone-500 hidden sm:inline">
            হিজিবিজি পাবলিশার্স · কাজের সুযোগ
          </span>
        </div>

        {/* Hero Section */}
        <section className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-amber-900/90 text-white shadow-xl border border-emerald-900/20 px-6 py-8 sm:px-10 sm:py-12">
          <div
            className="absolute inset-0 opacity-30 pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(circle at 85% 20%, rgba(251, 191, 36, 0.45), transparent 50%), radial-gradient(circle at 12% 85%, rgba(16, 185, 129, 0.35), transparent 45%)',
            }}
          />
          <div className="relative z-10 max-w-3xl space-y-4">
            <span className="inline-flex items-center px-3 py-1 rounded-lg bg-amber-400/20 border border-amber-300/40 text-xs sm:text-sm font-semibold text-amber-200 tracking-wide">
              Work From Home • পার্ট-টাইম
            </span>

            <h1 className="text-2xl sm:text-4xl md:text-5xl font-bold font-serif-bn leading-tight [text-wrap:balance]">
              রিমোট ডিজিটাল অ্যাসিস্ট্যান্ট নিয়োগ
            </h1>

            <p className="text-sm sm:text-base text-emerald-100/95 leading-relaxed max-w-2xl">
              HIJIBIJI Publisher-এর ডিজিটাল প্রোজেক্ট ও বুক প্রমোশনের জন্য নিয়মানুবর্তী এবং দায়িত্বশীল রিমোট অ্যাসিস্ট্যান্ট প্রয়োজন।
            </p>

            <div className="pt-1">
              <a
                href="#application-form"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-sm transition shadow-md whitespace-nowrap min-h-[44px]"
              >
                <span>এখনই আবেদন করুন</span>
                <ArrowDown className="w-4 h-4 shrink-0" />
              </a>
            </div>
          </div>
        </section>

        {/* 4 Highlight Cards */}
        <section aria-label="পদের মূল তথ্য" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {HIGHLIGHT_CARDS.map((card) => {
            const IconComp = card.icon;
            return (
              <article
                key={card.label}
                className="bg-white rounded-3xl border border-stone-200/90 p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-3"
              >
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-800 flex items-center justify-center shrink-0">
                  <IconComp className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-stone-500">
                    {card.label}
                  </p>
                  <h2 className="text-sm sm:text-base font-bold font-serif-bn text-stone-900 leading-snug tabular-nums">
                    {card.value}
                  </h2>
                </div>
              </article>
            );
          })}
        </section>

        {/* Responsibilities & Requirements */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 items-stretch">
          {/* Responsibilities */}
          <div className="bg-white rounded-3xl border border-stone-200/90 p-6 sm:p-8 shadow-xs space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-center shrink-0">
                <ClipboardList className="w-5 h-5" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold font-serif-bn text-stone-900">
                কাজের বিবরণ
              </h2>
            </div>

            <ol className="space-y-4">
              {RESPONSIBILITIES.map((item, idx) => {
                const bnNum = ['১', '২', '৩'][idx] || String(idx + 1);
                return (
                  <li key={idx} className="flex items-start gap-3.5">
                    <span className="w-7 h-7 rounded-xl bg-emerald-800 text-amber-200 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {bnNum}
                    </span>
                    <p className="text-sm sm:text-base text-stone-700 leading-relaxed">
                      {item}
                    </p>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Requirements */}
          <div className="bg-white rounded-3xl border border-stone-200/90 p-6 sm:p-8 shadow-xs space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold font-serif-bn text-stone-900">
                যোগ্যতা
              </h2>
            </div>

            <ul className="space-y-3.5">
              {REQUIREMENTS.map((req, idx) => (
                <li key={idx} className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  <p className="text-sm sm:text-base text-stone-700 leading-relaxed">
                    {req}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Application Form Section */}
        <section
          id="application-form"
          className="max-w-3xl mx-auto bg-white rounded-3xl border border-stone-200/90 shadow-md overflow-hidden scroll-mt-24"
        >
          <div className="px-6 py-5 sm:px-8 sm:py-6 border-b border-stone-100 bg-gradient-to-r from-emerald-50/70 via-amber-50/50 to-white">
            <p className="text-xs font-bold text-emerald-800 mb-1">
              অনলাইন আবেদন ফর্ম
            </p>
            <h2 className="text-xl sm:text-2xl font-bold font-serif-bn text-stone-900">
              রিমোট ডিজিটাল অ্যাসিস্ট্যান্ট পদের জন্য আবেদন
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-1">
              নিচের তথ্যগুলো সঠিকভাবে পূরণ করে জমা দিন। নির্বাচিত প্রার্থীদের হোয়াটসঅ্যাপে জানানো হবে।
            </p>
          </div>

          <div className="p-6 sm:p-8">
            {submittedSuccess ? (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-300 p-6 sm:p-8 text-center space-y-4">
                <div className="w-14 h-14 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="space-y-2 max-w-lg mx-auto">
                  <h3 className="text-lg sm:text-xl font-bold font-serif-bn text-emerald-950">
                    আবেদন গৃহীত হয়েছে
                  </h3>
                  <p className="text-sm sm:text-base font-medium text-emerald-900 leading-relaxed">
                    আপনার আবেদন সফলভাবে জমা হয়েছে। শর্টলিস্ট হলে আমরা শীঘ্রই হোয়াটসঅ্যাপে যোগাযোগ করবো।
                  </p>
                </div>
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <Link
                    href="/"
                    className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-emerald-800 hover:bg-emerald-900 text-white font-semibold text-sm transition text-center whitespace-nowrap"
                  >
                    হোমপেজে ফিরে যান
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSubmittedSuccess(false)}
                    className="w-full sm:w-auto px-6 py-3 rounded-2xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 font-semibold text-sm transition cursor-pointer whitespace-nowrap"
                  >
                    অন্য আবেদন জমা দিন
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {formError && (
                  <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-xs sm:text-sm text-red-700 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Full Name & WhatsApp Number */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="career-full-name"
                      className="block text-xs sm:text-sm font-semibold text-stone-800 mb-1.5"
                    >
                      পুরো নাম (Full Name) *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="career-full-name"
                        required
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="আপনার সম্পূর্ণ নাম লিখুন"
                        className="w-full border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 bg-white min-h-[44px]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="career-whatsapp"
                      className="block text-xs sm:text-sm font-semibold text-stone-800 mb-1.5"
                    >
                      হোয়াটসঅ্যাপ নম্বর (WhatsApp Number) *
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="career-whatsapp"
                        required
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={whatsappNumber}
                        onChange={(e) =>
                          setWhatsappNumber(e.target.value.replace(/\D/g, '').slice(0, 10))
                        }
                        placeholder="১০ সংখ্যার নম্বর (যেমন: 9830123456)"
                        className="w-full border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 bg-white tabular-nums min-h-[44px]"
                      />
                    </div>
                  </div>
                </div>

                {/* Date of Birth & Current City/Address */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="career-dob"
                      className="block text-xs sm:text-sm font-semibold text-stone-800 mb-1.5"
                    >
                      জন্মতারিখ (Date of Birth) *
                    </label>
                    <div className="relative">
                      <Calendar className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="career-dob"
                        required
                        type="date"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        className="w-full border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 bg-white min-h-[44px]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="career-city"
                      className="block text-xs sm:text-sm font-semibold text-stone-800 mb-1.5"
                    >
                      বর্তমান ঠিকানা / শহর (Current City/Address) *
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="career-city"
                        required
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="যেমন: কলকাতা / হাওড়া / শিলিগুড়ি"
                        className="w-full border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 bg-white min-h-[44px]"
                      />
                    </div>
                  </div>
                </div>

                {/* Preferred Working Time */}
                <div>
                  <label
                    htmlFor="career-preferred-slot"
                    className="block text-xs sm:text-sm font-semibold text-stone-800 mb-1.5"
                  >
                    দিনে কোন সময়টায় কাজ করতে পারবেন? *
                  </label>
                  <div className="relative">
                    <Clock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="career-preferred-slot"
                      required
                      value={preferredSlot}
                      onChange={(e) => setPreferredSlot(e.target.value)}
                      className="w-full border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 bg-white cursor-pointer min-h-[44px]"
                    >
                      <option value="">সময় নির্বাচন করুন</option>
                      {PREFERRED_TIME_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Prior Experience (Optional) */}
                <div>
                  <label
                    htmlFor="career-experience"
                    className="block text-xs sm:text-sm font-semibold text-stone-800 mb-1.5"
                  >
                    আগে সোশ্যাল মিডিয়া বা ডিজিটাল কাজের অভিজ্ঞতা আছে কি? (ঐচ্ছিক)
                  </label>
                  <div className="relative">
                    <Briefcase className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5 pointer-events-none" />
                    <textarea
                      id="career-experience"
                      rows={3}
                      value={experience}
                      onChange={(e) => setExperience(e.target.value)}
                      placeholder="যদি আগে কোনো ফেসবুক পেজ, গ্রুপ বা ডিজিটাল প্রোমোশনের কাজ করে থাকেন তবে সংক্ষেপে লিখুন..."
                      className="w-full border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 bg-white"
                    />
                  </div>
                </div>

                {/* Required Checkbox */}
                <div className="rounded-2xl bg-amber-50/70 border border-amber-200/90 p-4 sm:p-5">
                  <label className="flex items-start gap-3 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      required
                      checked={deviceConfirmed}
                      onChange={(e) => setDeviceConfirmed(e.target.checked)}
                      className="mt-1 w-4 h-4 rounded border-stone-400 text-emerald-800 focus:ring-emerald-700 cursor-pointer shrink-0"
                    />
                    <span className="text-xs sm:text-sm font-medium text-stone-800 leading-relaxed">
                      আমার কাছে নিজস্ব স্মার্টফোন/ল্যাপটপ ও ভালো ইন্টারনেট কানেকশন আছে এবং আমি নিয়মিত কাজ করতে আগ্রহী।
                    </span>
                  </label>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 px-6 rounded-2xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-sm sm:text-base transition shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed min-h-[48px]"
                >
                  {submitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                      <span>জমা দেওয়া হচ্ছে...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4 text-amber-300 shrink-0" />
                      <span>আবেদন জমা দিন</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </section>
      </main>

      <Footer onOpenPolicy={setActivePolicy} />
      <PolicyModal type={activePolicy} onClose={() => setActivePolicy(null)} />
    </div>
  );
}
