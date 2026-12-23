'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import {
  Lock,
  LogOut,
  Calendar,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  RotateCw,
  BookOpen,
  Users,
  Clock,
  ClipboardList,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';

const SESSION_KEY = 'hijibiji_team_member';

interface LoggedInMember {
  id: string;
  name: string;
}

interface JoinedCampaignAsset {
  id: string;
  book_title: string;
  asset_number: number;
  poster_drive_link: string;
  caption_text: string;
}

interface MemberDailyTask {
  id: string;
  task_date: string;
  member_id: string;
  asset_id: string;
  facebook_group: string;
  status: string;
  completed_at?: string | null;
  campaign_assets?: JoinedCampaignAsset | JoinedCampaignAsset[] | null;
}

function getLocalTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function resolveAsset(task: MemberDailyTask): JoinedCampaignAsset | null {
  if (!task.campaign_assets) return null;
  if (Array.isArray(task.campaign_assets)) {
    return task.campaign_assets[0] || null;
  }
  return task.campaign_assets;
}

function formatCompletedTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDateLabel(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (match) {
    const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
  }
  return dateStr;
}

export default function TeamDashboardClient() {
  const [hydrated, setHydrated] = useState(false);
  const [member, setMember] = useState<LoggedInMember | null>(null);

  // PIN login state
  const [pinInput, setPinInput] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Dashboard state
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalTodayIso());
  const [tasks, setTasks] = useState<MemberDailyTask[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [tasksError, setTasksError] = useState<string | null>(null);
  const [markingTaskId, setMarkingTaskId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Restore session from sessionStorage after mount to avoid hydration mismatch
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = sessionStorage.getItem(SESSION_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<LoggedInMember>;
          if (parsed && typeof parsed.id === 'string' && typeof parsed.name === 'string') {
            setMember({ id: parsed.id, name: parsed.name });
          }
        }
      } catch {
        // Ignore storage errors
      }
      setHydrated(true);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const fetchMemberTasks = useCallback(async (memberId: string, dateStr: string) => {
    setTasksLoading(true);
    setTasksError(null);
    try {
      const { data, error } = await supabase
        .from('daily_tasks')
        .select('*, campaign_assets(*)')
        .eq('member_id', memberId)
        .eq('task_date', dateStr)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setTasks((data || []) as MemberDailyTask[]);
    } catch (err: any) {
      console.warn('Error loading member tasks:', err);
      setTasksError(err?.message || 'কাজের তালিকা লোড করতে সমস্যা হয়েছে।');
      setTasks([]);
    } finally {
      setTasksLoading(false);
    }
  }, []);

  const memberId = member?.id || '';

  useEffect(() => {
    if (!memberId || !selectedDate) return;
    const timer = setTimeout(() => {
      fetchMemberTasks(memberId, selectedDate);
    }, 0);
    return () => clearTimeout(timer);
  }, [memberId, selectedDate, fetchMemberTasks]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const cleanPin = pinInput.replace(/\D/g, '').trim();

    if (cleanPin.length !== 4) {
      setLoginError('ভুল পিন অথবা আপনার অ্যাকাউন্টটি নিষ্ক্রিয়।');
      return;
    }

    setLoginLoading(true);
    try {
      const { data, error } = await supabase
        .from('team_members')
        .select('id, name')
        .eq('pin', cleanPin)
        .eq('is_active', true)
        .maybeSingle();

      if (error || !data) {
        setLoginError('ভুল পিন অথবা আপনার অ্যাকাউন্টটি নিষ্ক্রিয়।');
        return;
      }

      const loggedIn: LoggedInMember = { id: data.id, name: data.name };
      try {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(loggedIn));
      } catch {
        // Ignore storage errors
      }
      setMember(loggedIn);
      setPinInput('');
    } catch {
      setLoginError('ভুল পিন অথবা আপনার অ্যাকাউন্টটি নিষ্ক্রিয়।');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    setMember(null);
    setTasks([]);
    setTasksError(null);
    setPinInput('');
    setLoginError(null);
  };

  const handleMarkAsDone = async (task: MemberDailyTask) => {
    if (!member) return;
    setMarkingTaskId(task.id);
    setTasksError(null);

    const completedAt = new Date().toISOString();
    const prevTasks = tasks;

    setTasks((list) =>
      list.map((t) =>
        t.id === task.id ? { ...t, status: 'Done', completed_at: completedAt } : t
      )
    );

    try {
      const { error } = await supabase
        .from('daily_tasks')
        .update({ status: 'Done', completed_at: completedAt })
        .eq('id', task.id)
        .eq('member_id', member.id);

      if (error) throw error;
      showToast('কাজটি সফলভাবে সম্পন্ন (Done) হিসেবে চিহ্নিত হয়েছে।', 'success');
    } catch (err: any) {
      setTasks(prevTasks);
      const msg = err?.message || 'স্ট্যাটাস আপডেট করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
      setTasksError(msg);
      showToast(msg, 'error');
    } finally {
      setMarkingTaskId(null);
    }
  };

  const completedCount = tasks.filter(
    (t) => (t.status || '').trim().toLowerCase() === 'done'
  ).length;
  const pendingCount = tasks.length - completedCount;

  return (
    <div className="min-h-screen flex flex-col bg-amber-50/30 text-stone-900">
      {/* Private Editorial Top Bar (No Admin or Other-Member Links) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-amber-100 shadow-xs">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white border border-amber-200 overflow-hidden flex items-center justify-center shrink-0">
              <Image
                src="/logo.png"
                alt="হিজিবিজি পাবলিশার্স"
                width={40}
                height={40}
                className="w-full h-full object-contain p-0.5"
                priority
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="min-w-0">
              <p className="text-base sm:text-lg font-bold font-serif-bn text-emerald-950 leading-tight truncate">
                হিজিবিজি পাবলিশার্স
              </p>
              <p className="text-[11px] text-amber-800 font-medium truncate">
                টিম ওয়ার্ক ড্যাশবোর্ড
              </p>
            </div>
          </div>

          {member && (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-stone-50 hover:bg-red-50 hover:border-red-200 text-stone-700 hover:text-red-700 text-xs font-semibold transition cursor-pointer shrink-0 whitespace-nowrap min-h-[40px]"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Logout</span>
            </button>
          )}
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-5 z-50 w-[calc(100%-2rem)] sm:w-auto max-w-sm px-4 py-3 rounded-2xl shadow-xl border text-xs sm:text-sm font-semibold flex items-center gap-2.5 ${
            toast.type === 'success'
              ? 'bg-emerald-900 text-white border-emerald-700'
              : 'bg-red-700 text-white border-red-500'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-amber-200 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      <main className="max-w-3xl mx-auto px-4 py-6 sm:py-10 flex-1 w-full">
        {!hydrated ? (
          <div className="flex items-center justify-center py-20 text-sm text-stone-500">
            লোড হচ্ছে...
          </div>
        ) : !member ? (
          /* 1. PIN LOGIN SCREEN */
          <section className="max-w-sm mx-auto mt-4 sm:mt-10 bg-white rounded-3xl border border-stone-200/90 shadow-lg p-6 sm:p-8 space-y-6">
            <div className="text-center space-y-2.5">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <h1 className="text-2xl font-bold font-serif-bn text-stone-900">
                টিম মেম্বার লগইন
              </h1>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                আপনার আজকের কাজের তালিকা দেখতে ৪-সংখ্যার ব্যক্তিগত PIN দিন।
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              {loginError && (
                <div className="rounded-2xl bg-red-50 border border-red-200 p-3.5 text-xs sm:text-sm font-medium text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="team-pin-input"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  ৪-সংখ্যার পিন (4-digit PIN)
                </label>
                <input
                  id="team-pin-input"
                  type="password"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={4}
                  required
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                    if (loginError) setLoginError(null);
                  }}
                  placeholder="••••"
                  className="w-full text-center text-2xl font-mono tracking-[0.55em] border border-stone-300 rounded-2xl px-4 py-3 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 bg-white tabular-nums min-h-[52px]"
                />
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-3.5 px-6 rounded-2xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-sm sm:text-base transition shadow-md cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed min-h-[48px]"
              >
                {loginLoading ? 'যাচাই হচ্ছে...' : 'লগইন করুন'}
              </button>
            </form>
          </section>
        ) : (
          /* 2. MEMBER DASHBOARD */
          <div className="space-y-6">
            {/* Greeting & Date Selector Banner */}
            <section className="rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-amber-900/90 text-white p-5 sm:p-7 shadow-lg border border-emerald-900/20 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-amber-300 tracking-wide">
                    দৈনিক কাজের তালিকা
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-bold font-serif-bn leading-tight">
                    নমস্কার, {member.name}
                  </h1>
                  <p className="text-xs sm:text-sm text-emerald-100/90 tabular-nums">
                    {formatDateLabel(selectedDate)} · মোট কাজ: {tasks.length} · সম্পন্ন:{' '}
                    {completedCount} · বাকি: {pendingCount}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-emerald-900 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="date"
                      aria-label="তারিখ নির্বাচন করুন"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="bg-white text-stone-900 text-xs sm:text-sm font-semibold rounded-xl pl-9 pr-3 py-2.5 border border-amber-200 outline-none focus:ring-2 focus:ring-amber-300 tabular-nums min-h-[44px]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => fetchMemberTasks(member.id, selectedDate)}
                    aria-label="রিফ্রেশ করুন"
                    className="p-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white transition cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
                  >
                    <RotateCw
                      className={`w-4 h-4 ${tasksLoading ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>
              </div>
            </section>

            {tasksError && (
              <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-xs sm:text-sm text-red-700 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{tasksError}</span>
              </div>
            )}

            {/* Tasks List */}
            {tasksLoading ? (
              <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center text-sm text-stone-500">
                আপনার কাজগুলো লোড হচ্ছে...
              </div>
            ) : tasks.length === 0 ? (
              <div className="bg-white rounded-3xl border border-stone-200 p-10 sm:p-12 text-center space-y-3 shadow-xs">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-center mx-auto">
                  <ClipboardList className="w-6 h-6" />
                </div>
                <p className="text-base sm:text-lg font-bold font-serif-bn text-stone-800">
                  আজকের জন্য আপনার কোনো কাজ অ্যাসাইন করা নেই।
                </p>
                <p className="text-xs sm:text-sm text-stone-500">
                  অন্য তারিখের কাজ দেখতে উপরের তারিখ পরিবর্তন করুন।
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {tasks.map((task, idx) => {
                  const asset = resolveAsset(task);
                  const isDone = (task.status || '').trim().toLowerCase() === 'done';
                  const completedTimeStr = formatCompletedTime(task.completed_at);

                  return (
                    <article
                      key={task.id}
                      className={`bg-white rounded-3xl border shadow-xs p-5 sm:p-6 space-y-5 transition ${
                        isDone ? 'border-emerald-200/90 bg-emerald-50/15' : 'border-stone-200/90'
                      }`}
                    >
                      {/* Top Header: Book Title & Asset # + Status */}
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-4">
                        <div className="space-y-1.5 min-w-0">
                          <p className="text-xs font-semibold text-stone-500 tabular-nums">
                            কাজ #{idx + 1} · বইয়ের নাম ও পোস্টার নম্বর
                          </p>
                          <h2 className="text-lg sm:text-xl font-bold font-serif-bn text-stone-900 flex items-center gap-2 flex-wrap">
                            <BookOpen className="w-5 h-5 text-emerald-800 shrink-0" />
                            <span>{asset?.book_title || 'বইয়ের তথ্য পাওয়া যায়নি'}</span>
                            {asset && (
                              <span className="font-mono text-sm font-bold text-amber-900 tabular-nums">
                                · পোস্টার #{asset.asset_number}
                              </span>
                            )}
                          </h2>
                        </div>

                        {isDone ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>সম্পন্ন (Done)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold shrink-0">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>Pending</span>
                          </span>
                        )}
                      </div>

                      {/* Facebook Group */}
                      <div className="flex items-start gap-2.5 text-sm">
                        <Users className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-[11px] font-semibold text-stone-500">
                            ফেসবুক গ্রুপ
                          </p>
                          <p className="font-bold text-stone-900">
                            {task.facebook_group || '—'}
                          </p>
                        </div>
                      </div>

                      {/* Open Poster & Open Caption Buttons */}
                      {(asset?.poster_drive_link || asset?.caption_text) && (
                        <div className="flex flex-col sm:flex-row flex-wrap gap-3">
                          {asset?.poster_drive_link && (
                            <a
                              href={asset.poster_drive_link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 font-bold text-sm transition shadow-2xs min-h-[46px]"
                            >
                              <ExternalLink className="w-4 h-4 shrink-0" />
                              <span>পোস্টার খুলুন (Open Poster)</span>
                            </a>
                          )}

                          {asset?.caption_text && /^https?:\/\//i.test(asset.caption_text.trim()) && (
                            <a
                              href={asset.caption_text.trim()}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white border border-stone-900 font-bold text-sm transition shadow-2xs min-h-[46px]"
                            >
                              <ExternalLink className="w-4 h-4 text-amber-300 shrink-0" />
                              <span>Open Caption</span>
                            </a>
                          )}
                        </div>
                      )}

                      {/* Status Action Footer */}
                      <div className="pt-1 border-t border-stone-100">
                        {isDone ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 text-xs sm:text-sm">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100/80 text-emerald-800 font-semibold border border-emerald-200/80">
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              <span>সম্পন্ন (Done)</span>
                            </span>
                            {completedTimeStr && (
                              <span className="text-xs text-stone-500 tabular-nums">
                                সম্পন্ন হয়েছে: {completedTimeStr}
                              </span>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={markingTaskId === task.id}
                            onClick={() => handleMarkAsDone(task)}
                            className="mt-3 w-full py-3.5 px-6 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm sm:text-base transition shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed min-h-[48px]"
                          >
                            <CheckCircle2 className="w-5 h-5 text-amber-300 shrink-0" />
                            <span>
                              {markingTaskId === task.id
                                ? 'আপডেট হচ্ছে...'
                                : 'কাজ সম্পন্ন হয়েছে (Mark as Done)'}
                            </span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Quiet Footer (No Admin or External Dashboard Links) */}
      <footer className="py-6 px-4 text-center text-[11px] text-stone-500 border-t border-stone-200/70">
        © ২০২৬ হিজিবিজি পাবলিশার্স (HIJIBIJI PUBLISHERS)
      </footer>
    </div>
  );
}
