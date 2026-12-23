'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Users,
  Images,
  CalendarCheck2,
  PlusCircle,
  Trash2,
  ExternalLink,
  RotateCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Shuffle,
  Search,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { supabase, Book } from '@/lib/supabase';

export interface TeamMember {
  id: string;
  created_at?: string;
  name: string;
  pin: string;
  assigned_groups?: string | null;
  is_active: boolean;
}

export interface CampaignAsset {
  id: string;
  created_at?: string;
  book_title: string;
  asset_number: number;
  poster_drive_link: string;
  caption_text: string;
}

export interface DailyTask {
  id: string;
  created_at?: string;
  task_date: string;
  member_id: string;
  asset_id: string;
  facebook_group: string;
  status: string;
  completed_at?: string | null;
}

type CampaignSubTab = 'team' | 'assets' | 'tasks';

interface CampaignTeamTabProps {
  books?: Book[];
}

function getLocalTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseGroups(raw?: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((g) => g.trim())
    .filter(Boolean);
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatShortDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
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

function normalizeDrivePreviewUrl(url?: string | null): string {
  if (!url) return '';
  return url.trim();
}

export function CampaignTeamTab({ books = [] }: CampaignTeamTabProps) {
  const [subTab, setSubTab] = useState<CampaignSubTab>('tasks');

  // Shared data state
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [assets, setAssets] = useState<CampaignAsset[]>([]);
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Team Member form state
  const [memberName, setMemberName] = useState('');
  const [memberPin, setMemberPin] = useState('');
  const [memberGroups, setMemberGroups] = useState('');
  const [memberActive, setMemberActive] = useState(true);
  const [savingMember, setSavingMember] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);

  // Campaign Asset form state
  const [assetBookTitle, setAssetBookTitle] = useState('');
  const [assetNumber, setAssetNumber] = useState('');
  const [assetDriveLink, setAssetDriveLink] = useState('');
  const [assetCaption, setAssetCaption] = useState('');
  const [savingAsset, setSavingAsset] = useState(false);
  const [busyAssetId, setBusyAssetId] = useState<string | null>(null);
  const [assetBookFilter, setAssetBookFilter] = useState<string>('All');
  const [assetSearch, setAssetSearch] = useState('');

  // Daily Tasks form & filter state
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalTodayIso());
  const [taskMemberId, setTaskMemberId] = useState('');
  const [taskAssetId, setTaskAssetId] = useState('');
  const [taskGroup, setTaskGroup] = useState('');
  const [savingTask, setSavingTask] = useState(false);
  const [autoAssigning, setAutoAssigning] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [membersRes, assetsRes, tasksRes] = await Promise.all([
        supabase.from('team_members').select('*').order('created_at', { ascending: false }),
        supabase
          .from('campaign_assets')
          .select('*')
          .order('book_title', { ascending: true })
          .order('asset_number', { ascending: true }),
        supabase
          .from('daily_tasks')
          .select('*')
          .order('task_date', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);

      if (membersRes.error) throw new Error(`team_members: ${membersRes.error.message}`);
      if (assetsRes.error) throw new Error(`campaign_assets: ${assetsRes.error.message}`);
      if (tasksRes.error) throw new Error(`daily_tasks: ${tasksRes.error.message}`);

      setMembers((membersRes.data || []) as TeamMember[]);
      setAssets((assetsRes.data || []) as CampaignAsset[]);
      setTasks((tasksRes.data || []) as DailyTask[]);
    } catch (err: any) {
      console.warn('Error loading Campaign & Team data:', err);
      setErrorMsg(err?.message || 'Campaign & Team ডেটা লোড করতে সমস্যা হয়েছে।');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadAll();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAll]);

  // Derived lookups
  const memberById = useMemo(() => {
    const map = new Map<string, TeamMember>();
    members.forEach((m) => map.set(m.id, m));
    return map;
  }, [members]);

  const assetById = useMemo(() => {
    const map = new Map<string, CampaignAsset>();
    assets.forEach((a) => map.set(a.id, a));
    return map;
  }, [assets]);

  const activeMembers = useMemo(
    () => members.filter((m) => m.is_active !== false),
    [members]
  );

  const distinctBookTitles = useMemo(() => {
    const set = new Set<string>();
    assets.forEach((a) => {
      if (a.book_title?.trim()) set.add(a.book_title.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [assets]);

  const bookTitleSuggestions = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => {
      if (b.title?.trim()) set.add(b.title.trim());
    });
    distinctBookTitles.forEach((t) => set.add(t));
    return Array.from(set);
  }, [books, distinctBookTitles]);

  const filteredAssets = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    return assets.filter((a) => {
      if (assetBookFilter !== 'All' && a.book_title !== assetBookFilter) return false;
      if (!q) return true;
      return (
        a.book_title.toLowerCase().includes(q) ||
        String(a.asset_number).includes(q) ||
        (a.caption_text || '').toLowerCase().includes(q)
      );
    });
  }, [assets, assetBookFilter, assetSearch]);

  const tasksForSelectedDate = useMemo(
    () => tasks.filter((t) => (t.task_date || '').slice(0, 10) === selectedDate),
    [tasks, selectedDate]
  );

  const doneCountForDate = useMemo(
    () =>
      tasksForSelectedDate.filter((t) => (t.status || '').trim().toLowerCase() === 'done').length,
    [tasksForSelectedDate]
  );

  const selectedMemberGroups = useMemo(() => {
    if (!taskMemberId) return [];
    const m = memberById.get(taskMemberId);
    return parseGroups(m?.assigned_groups);
  }, [taskMemberId, memberById]);

  // Auto-suggest next asset number when book title matches existing assets
  const suggestedNextAssetNumber = useMemo(() => {
    const t = assetBookTitle.trim().toLowerCase();
    if (!t) return '';
    const matching = assets.filter((a) => a.book_title.trim().toLowerCase() === t);
    if (matching.length === 0) return '1';
    const maxNo = Math.max(...matching.map((a) => Number(a.asset_number) || 0));
    return String(maxNo + 1);
  }, [assetBookTitle, assets]);

  // --- Team Member Handlers ---
  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedName = memberName.trim();
    const cleanPin = memberPin.replace(/\D/g, '');
    const trimmedGroups = memberGroups.trim();

    if (!trimmedName) {
      setErrorMsg('সদস্যের নাম লিখুন।');
      return;
    }
    if (cleanPin.length !== 4) {
      setErrorMsg('PIN অবশ্যই ঠিক ৪ সংখ্যার (যেমন: 4821) হতে হবে।');
      return;
    }
    if (members.some((m) => String(m.pin).trim() === cleanPin)) {
      setErrorMsg(`PIN "${cleanPin}" ইতিমধ্যে অন্য সদস্যের জন্য ব্যবহৃত হয়েছে।`);
      return;
    }

    setSavingMember(true);
    try {
      const { data, error } = await supabase
        .from('team_members')
        .insert({
          name: trimmedName,
          pin: cleanPin,
          assigned_groups: trimmedGroups || null,
          is_active: memberActive,
        })
        .select('*')
        .single();

      if (error) {
        if (error.code === '23505' || error.message.toLowerCase().includes('unique')) {
          throw new Error(`PIN "${cleanPin}" ইতিমধ্যে ব্যবহৃত হয়েছে। অনুগ্রহ করে ভিন্ন ৪-সংখ্যার PIN দিন।`);
        }
        throw error;
      }

      setMembers((prev) => [data as TeamMember, ...prev]);
      setMemberName('');
      setMemberPin('');
      setMemberGroups('');
      setMemberActive(true);
      showToast(`"${trimmedName}" টিম মেম্বার হিসেবে যুক্ত হয়েছেন।`, 'success');
    } catch (err: any) {
      const msg = err?.message || 'মেম্বার যোগ করতে সমস্যা হয়েছে।';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSavingMember(false);
    }
  };

  const handleToggleMemberActive = async (member: TeamMember) => {
    setBusyMemberId(member.id);
    setErrorMsg(null);
    const nextVal = !member.is_active;
    const prev = members;
    setMembers((list) => list.map((m) => (m.id === member.id ? { ...m, is_active: nextVal } : m)));

    try {
      const { error } = await supabase
        .from('team_members')
        .update({ is_active: nextVal })
        .eq('id', member.id);

      if (error) throw error;
      showToast(
        `${member.name} এখন ${nextVal ? 'Active' : 'Inactive'}।`,
        'success'
      );
    } catch (err: any) {
      setMembers(prev);
      const msg = err?.message || 'স্ট্যাটাস আপডেট করা যায়নি।';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleDeleteMember = async (member: TeamMember) => {
    const confirmed = window.confirm(
      `আপনি কি নিশ্চিতভাবে "${member.name}"-কে টিম থেকে ডিলিট করতে চান?`
    );
    if (!confirmed) return;

    setBusyMemberId(member.id);
    setErrorMsg(null);
    try {
      const { error } = await supabase.from('team_members').delete().eq('id', member.id);
      if (error) throw error;
      setMembers((prev) => prev.filter((m) => m.id !== member.id));
      if (taskMemberId === member.id) setTaskMemberId('');
      showToast(`"${member.name}" ডিলিট করা হয়েছে।`, 'success');
    } catch (err: any) {
      const msg =
        err?.message ||
        'মেম্বার ডিলিট করা যায়নি (যদি তার অধীনে ডেইলি টাস্ক থাকে, তবে আগে Inactive করুন বা টাস্কগুলো ডিলিট করুন)।';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setBusyMemberId(null);
    }
  };

  // --- Campaign Assets Handlers ---
  const handleAddAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedTitle = assetBookTitle.trim();
    const numVal = parseInt(assetNumber, 10);
    const trimmedLink = assetDriveLink.trim();
    const trimmedCaption = assetCaption.trim();

    if (!trimmedTitle) {
      setErrorMsg('বইয়ের নাম (Book Title) লিখুন।');
      return;
    }
    if (Number.isNaN(numVal) || numVal < 1) {
      setErrorMsg('সঠিক Asset Number দিন (যেমন: 1 থেকে 30)।');
      return;
    }
    if (!trimmedLink || !/^https?:\/\//i.test(trimmedLink)) {
      setErrorMsg('সঠিক Poster Google Drive Link (https://...) দিন।');
      return;
    }
    if (!trimmedCaption || !/^https?:\/\//i.test(trimmedCaption)) {
      setErrorMsg('সঠিক Caption Google Drive Link (https://...) দিন।');
      return;
    }

    setSavingAsset(true);
    try {
      const { data, error } = await supabase
        .from('campaign_assets')
        .insert({
          book_title: trimmedTitle,
          asset_number: numVal,
          poster_drive_link: trimmedLink,
          caption_text: trimmedCaption,
        })
        .select('*')
        .single();

      if (error) {
        if (error.code === '23505') {
          throw new Error(`"${trimmedTitle}"-এর Asset #${numVal} ইতিমধ্যে আছে।`);
        }
        throw error;
      }

      setAssets((prev) =>
        [...prev, data as CampaignAsset].sort((a, b) => {
          const cmp = a.book_title.localeCompare(b.book_title);
          return cmp !== 0 ? cmp : a.asset_number - b.asset_number;
        })
      );
      setAssetNumber(String(numVal + 1));
      setAssetDriveLink('');
      setAssetCaption('');
      showToast(`"${trimmedTitle}" — Asset #${numVal} যুক্ত হয়েছে।`, 'success');
    } catch (err: any) {
      const msg = err?.message || 'Asset যোগ করতে সমস্যা হয়েছে।';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSavingAsset(false);
    }
  };

  const handleDeleteAsset = async (asset: CampaignAsset) => {
    const confirmed = window.confirm(
      `আপনি কি নিশ্চিতভাবে "${asset.book_title}" (Asset #${asset.asset_number}) ডিলিট করতে চান?`
    );
    if (!confirmed) return;

    setBusyAssetId(asset.id);
    setErrorMsg(null);
    try {
      const { error } = await supabase.from('campaign_assets').delete().eq('id', asset.id);
      if (error) throw error;
      setAssets((prev) => prev.filter((a) => a.id !== asset.id));
      if (taskAssetId === asset.id) setTaskAssetId('');
      showToast(`Asset #${asset.asset_number} ডিলিট করা হয়েছে।`, 'success');
    } catch (err: any) {
      const msg =
        err?.message ||
        'Asset ডিলিট করা যায়নি (যদি এটি কোনো ডেইলি টাস্কে যুক্ত থাকে, তবে আগে সেই টাস্ক ডিলিট করুন)।';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setBusyAssetId(null);
    }
  };

  // --- Daily Tasks Handlers ---
  const handleSelectTaskMember = (nextMemberId: string) => {
    setTaskMemberId(nextMemberId);
    const m = memberById.get(nextMemberId);
    const groups = parseGroups(m?.assigned_groups);
    if (groups.length > 0 && !taskGroup.trim()) {
      setTaskGroup(groups[0]);
    } else if (groups.length > 0 && !groups.includes(taskGroup.trim())) {
      setTaskGroup(groups[0]);
    }
  };

  const handleGenerateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedDate) {
      setErrorMsg('Task Date নির্বাচন করুন।');
      return;
    }
    if (!taskMemberId) {
      setErrorMsg('একজন Team Member নির্বাচন করুন।');
      return;
    }
    if (!taskAssetId) {
      setErrorMsg('একটি Book Title ও Asset # নির্বাচন করুন।');
      return;
    }
    const cleanGroup = taskGroup.trim();
    if (!cleanGroup) {
      setErrorMsg('Facebook Group-এর নাম লিখুন।');
      return;
    }

    setSavingTask(true);
    try {
      const { data, error } = await supabase
        .from('daily_tasks')
        .insert({
          task_date: selectedDate,
          member_id: taskMemberId,
          asset_id: taskAssetId,
          facebook_group: cleanGroup,
          status: 'Pending',
        })
        .select('*')
        .single();

      if (error) throw error;

      setTasks((prev) => [data as DailyTask, ...prev]);
      setTaskAssetId('');
      setTaskGroup('');
      showToast(`${formatShortDate(selectedDate)}-এর জন্য টাস্ক অ্যাসাইন হয়েছে।`, 'success');
    } catch (err: any) {
      const msg = err?.message || 'টাস্ক তৈরি করতে সমস্যা হয়েছে।';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSavingTask(false);
    }
  };

  const handleAutoAssignSpamFree = async () => {
    setErrorMsg(null);
    if (activeMembers.length === 0) {
      setErrorMsg('কোনো Active Team Member নেই। আগে Team Members ট্যাব থেকে সদস্য যোগ বা Active করুন।');
      return;
    }
    if (assets.length === 0) {
      setErrorMsg('Assets Library-তে কোনো পোস্টার বা ক্যাপশন নেই। আগে Assets যোগ করুন।');
      return;
    }

    // Members who do not yet have a task on selectedDate
    const assignedMemberIdsToday = new Set(tasksForSelectedDate.map((t) => t.member_id));
    const eligibleMembers = activeMembers.filter((m) => !assignedMemberIdsToday.has(m.id));

    if (eligibleMembers.length === 0) {
      showToast(
        `${formatShortDate(selectedDate)} তারিখে সকল Active সদস্যকে ইতিমধ্যে টাস্ক দেওয়া হয়েছে।`,
        'success'
      );
      return;
    }

    // Assets already used on selectedDate (strict spam-free: never repeat on same date)
    const usedAssetsToday = new Set(tasksForSelectedDate.map((t) => t.asset_id));

    // Historical usage stats for smart rotation
    const globalAssetUsageCount = new Map<string, number>();
    const memberAssetUsed = new Map<string, Set<string>>();
    const memberTaskCount = new Map<string, number>();
    const memberLastBook = new Map<string, string>();

    // tasks are ordered newest first
    for (const t of tasks) {
      globalAssetUsageCount.set(t.asset_id, (globalAssetUsageCount.get(t.asset_id) || 0) + 1);
      memberTaskCount.set(t.member_id, (memberTaskCount.get(t.member_id) || 0) + 1);

      if (!memberAssetUsed.has(t.member_id)) {
        memberAssetUsed.set(t.member_id, new Set());
      }
      memberAssetUsed.get(t.member_id)!.add(t.asset_id);

      if (!memberLastBook.has(t.member_id)) {
        const a = assetById.get(t.asset_id);
        if (a?.book_title) {
          memberLastBook.set(t.member_id, a.book_title);
        }
      }
    }

    const usedBooksTodayCount = new Map<string, number>();
    for (const t of tasksForSelectedDate) {
      const a = assetById.get(t.asset_id);
      if (a?.book_title) {
        usedBooksTodayCount.set(a.book_title, (usedBooksTodayCount.get(a.book_title) || 0) + 1);
      }
    }

    const inserts: Array<{
      task_date: string;
      member_id: string;
      asset_id: string;
      facebook_group: string;
      status: string;
    }> = [];

    for (const member of eligibleMembers) {
      const candidates = assets.filter((a) => !usedAssetsToday.has(a.id));
      if (candidates.length === 0) break;

      const pastMemberAssets = memberAssetUsed.get(member.id) || new Set<string>();
      const lastBookForMember = memberLastBook.get(member.id) || '';

      // Score candidates: prefer globally unused -> unused by member -> rotated book title -> least used -> lower asset_number
      const sorted = [...candidates].sort((a, b) => {
        const aUsedByMember = pastMemberAssets.has(a.id) ? 1 : 0;
        const bUsedByMember = pastMemberAssets.has(b.id) ? 1 : 0;
        if (aUsedByMember !== bUsedByMember) return aUsedByMember - bUsedByMember;

        const aGlobal = globalAssetUsageCount.get(a.id) || 0;
        const bGlobal = globalAssetUsageCount.get(b.id) || 0;
        if (aGlobal !== bGlobal) return aGlobal - bGlobal;

        const aSameLastBook = a.book_title === lastBookForMember ? 1 : 0;
        const bSameLastBook = b.book_title === lastBookForMember ? 1 : 0;
        if (aSameLastBook !== bSameLastBook) return aSameLastBook - bSameLastBook;

        const aBookToday = usedBooksTodayCount.get(a.book_title) || 0;
        const bBookToday = usedBooksTodayCount.get(b.book_title) || 0;
        if (aBookToday !== bBookToday) return aBookToday - bBookToday;

        return a.asset_number - b.asset_number;
      });

      const chosenAsset = sorted[0];
      usedAssetsToday.add(chosenAsset.id);
      usedBooksTodayCount.set(
        chosenAsset.book_title,
        (usedBooksTodayCount.get(chosenAsset.book_title) || 0) + 1
      );

      // Rotate member's assigned Facebook groups based on past task count
      const groups = parseGroups(member.assigned_groups);
      const historyCount = memberTaskCount.get(member.id) || 0;
      const chosenGroup =
        groups.length > 0 ? groups[historyCount % groups.length] : 'General FB Group';

      inserts.push({
        task_date: selectedDate,
        member_id: member.id,
        asset_id: chosenAsset.id,
        facebook_group: chosenGroup,
        status: 'Pending',
      });
    }

    if (inserts.length === 0) {
      setErrorMsg(
        'এই তারিখের জন্য অব্যবহৃত (unused) কোনো Asset আর অবশিষ্ট নেই। অনুগ্রহ করে আরও পোস্টার/ক্যাপশন যোগ করুন।'
      );
      return;
    }

    setAutoAssigning(true);
    try {
      const { data, error } = await supabase
        .from('daily_tasks')
        .insert(inserts)
        .select('*');

      if (error) throw error;

      setTasks((prev) => [...((data || []) as DailyTask[]), ...prev]);

      const skipped = eligibleMembers.length - inserts.length;
      const msg =
        skipped > 0
          ? `${inserts.length} জন সদস্যকে ইউনিক Asset অ্যাসাইন করা হয়েছে (${skipped} জনের জন্য অব্যবহৃত Asset কম ছিল)।`
          : `সফলভাবে ${inserts.length} জন Active সদস্যকে স্প্যাম-ফ্রি ইউনিক Asset অ্যাসাইন করা হয়েছে!`;
      showToast(msg, 'success');
    } catch (err: any) {
      const msg = err?.message || 'অটো-অ্যাসাইন করতে সমস্যা হয়েছে।';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setAutoAssigning(false);
    }
  };

  const handleToggleTaskStatus = async (task: DailyTask) => {
    setBusyTaskId(task.id);
    setErrorMsg(null);
    const isCurrentlyDone = (task.status || '').trim().toLowerCase() === 'done';
    const nextStatus = isCurrentlyDone ? 'Pending' : 'Done';
    const nextCompletedAt = isCurrentlyDone ? null : new Date().toISOString();

    const prev = tasks;
    setTasks((list) =>
      list.map((t) =>
        t.id === task.id
          ? { ...t, status: nextStatus, completed_at: nextCompletedAt }
          : t
      )
    );

    try {
      const { error } = await supabase
        .from('daily_tasks')
        .update({ status: nextStatus, completed_at: nextCompletedAt })
        .eq('id', task.id);

      if (error) throw error;
      showToast(`টাস্ক স্ট্যাটাস "${nextStatus}"-এ আপডেট হয়েছে।`, 'success');
    } catch (err: any) {
      setTasks(prev);
      const msg = err?.message || 'টাস্ক স্ট্যাটাস আপডেট করা যায়নি।';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleDeleteTask = async (task: DailyTask) => {
    const memberNameLabel = memberById.get(task.member_id)?.name || 'Unknown';
    const confirmed = window.confirm(
      `আপনি কি নিশ্চিতভাবে ${memberNameLabel}-এর এই ডেইলি টাস্কটি ডিলিট করতে চান?`
    );
    if (!confirmed) return;

    setBusyTaskId(task.id);
    setErrorMsg(null);
    try {
      const { error } = await supabase.from('daily_tasks').delete().eq('id', task.id);
      if (error) throw error;
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      showToast('টাস্ক ডিলিট করা হয়েছে।', 'success');
    } catch (err: any) {
      const msg = err?.message || 'টাস্ক ডিলিট করা যায়নি।';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setBusyTaskId(null);
    }
  };

  return (
    <section className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-2xl shadow-xl border text-xs font-semibold flex items-center gap-2.5 ${
            toast.type === 'success'
              ? 'bg-emerald-900 text-white border-emerald-700'
              : 'bg-red-700 text-white border-red-500'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-200 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header & Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold font-serif-bn text-stone-900">
            Campaign &amp; Team — প্রচারণা টিম, পোস্টার লাইব্রেরি ও দৈনিক টাস্ক
          </h3>
          <p className="text-xs text-stone-500 tabular-nums">
            Active Members: {activeMembers.length}/{members.length} · Assets: {assets.length} ·{' '}
            {formatShortDate(selectedDate)} Progress: {doneCountForDate}/{tasksForSelectedDate.length} Done
          </p>
        </div>

        <button
          onClick={loadAll}
          type="button"
          className="text-xs bg-white border border-stone-300 hover:bg-stone-50 px-3.5 py-2 rounded-xl font-medium flex items-center gap-1.5 cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>রিফ্রেশ</span>
        </button>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2 p-1 bg-stone-200/70 rounded-2xl w-fit">
        <button
          type="button"
          onClick={() => setSubTab('tasks')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap tabular-nums ${
            subTab === 'tasks'
              ? 'bg-emerald-800 text-white shadow-xs'
              : 'text-stone-700 hover:bg-white/70'
          }`}
        >
          <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" />
          <span>Daily Routine &amp; Tracker ({tasksForSelectedDate.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('team')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap tabular-nums ${
            subTab === 'team'
              ? 'bg-emerald-800 text-white shadow-xs'
              : 'text-stone-700 hover:bg-white/70'
          }`}
        >
          <Users className="w-3.5 h-3.5 shrink-0" />
          <span>Team Members ({members.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('assets')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap tabular-nums ${
            subTab === 'assets'
              ? 'bg-emerald-800 text-white shadow-xs'
              : 'text-stone-700 hover:bg-white/70'
          }`}
        >
          <Images className="w-3.5 h-3.5 shrink-0" />
          <span>Assets Library ({assets.length})</span>
        </button>
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-2xl text-xs font-medium flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* SUB-TAB 1: TEAM MEMBERS */}
      {subTab === 'team' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Add Team Member Form */}
          <form
            onSubmit={handleAddMember}
            className="lg:col-span-4 bg-white rounded-3xl border border-stone-200 shadow-xs p-5 space-y-4 text-xs"
          >
            <h4 className="font-bold font-serif-bn text-base text-stone-900 flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-emerald-800 shrink-0" />
              <span>নতুন টিম মেম্বার যোগ করুন</span>
            </h4>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">
                Name (সদস্যের নাম) *
              </label>
              <input
                type="text"
                required
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                placeholder="যেমন: অরিত্র সেন"
                className="w-full border border-stone-300 rounded-xl px-3 py-2.5 outline-none focus:border-emerald-700 bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">
                4-Digit PIN (Unique) *
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                required
                value={memberPin}
                onChange={(e) => setMemberPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="যেমন: 4821"
                className="w-full border border-stone-300 rounded-xl px-3 py-2.5 outline-none focus:border-emerald-700 bg-white font-mono tracking-widest tabular-nums"
              />
            </div>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">
                Assigned Facebook Groups (কমা দিয়ে আলাদা করুন)
              </label>
              <textarea
                rows={3}
                value={memberGroups}
                onChange={(e) => setMemberGroups(e.target.value)}
                placeholder="যেমন: বাংলা বইপাড়া, পাঠক সমাজ কলকাতা, নতুন লেখক মঞ্চ"
                className="w-full border border-stone-300 rounded-xl px-3 py-2.5 outline-none focus:border-emerald-700 bg-white"
              />
            </div>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer select-none">
              <span className="font-semibold text-stone-800">Active Status</span>
              <input
                type="checkbox"
                checked={memberActive}
                onChange={(e) => setMemberActive(e.target.checked)}
                className="w-4 h-4 accent-emerald-800 cursor-pointer"
              />
            </label>

            <button
              type="submit"
              disabled={savingMember}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold transition shadow-xs cursor-pointer disabled:opacity-60"
            >
              {savingMember ? 'সংরক্ষণ হচ্ছে...' : 'মেম্বার যোগ করুন'}
            </button>
          </form>

          {/* Members List */}
          <div className="lg:col-span-8 bg-white rounded-3xl border border-stone-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-stone-50 text-stone-600 border-b border-stone-200 uppercase font-semibold">
                  <tr>
                    <th className="p-3.5">Name</th>
                    <th className="p-3.5 whitespace-nowrap">PIN</th>
                    <th className="p-3.5">Assigned Groups</th>
                    <th className="p-3.5 whitespace-nowrap">Status</th>
                    <th className="p-3.5 whitespace-nowrap text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-stone-700">
                  {loading && members.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-stone-400">
                        টিম মেম্বার লোড হচ্ছে...
                      </td>
                    </tr>
                  ) : members.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-stone-400">
                        এখনও কোনো টিম মেম্বার যোগ করা হয়নি।
                      </td>
                    </tr>
                  ) : (
                    members.map((m) => {
                      const groups = parseGroups(m.assigned_groups);
                      return (
                        <tr key={m.id} className="hover:bg-amber-50/30 transition">
                          <td className="p-3.5 align-top font-bold text-stone-900">
                            {m.name}
                          </td>
                          <td className="p-3.5 align-top whitespace-nowrap font-mono font-bold text-emerald-950 tabular-nums">
                            {m.pin}
                          </td>
                          <td className="p-3.5 align-top min-w-[200px]">
                            {groups.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {groups.map((g, i) => (
                                  <span
                                    key={`${m.id}-g-${i}`}
                                    className="text-[11px] text-stone-700 bg-stone-100 border border-stone-200 px-2 py-0.5 rounded-lg"
                                  >
                                    {g}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-stone-400 italic">গ্রুপ দেওয়া হয়নি</span>
                            )}
                          </td>
                          <td className="p-3.5 align-top whitespace-nowrap">
                            <button
                              type="button"
                              disabled={busyMemberId === m.id}
                              onClick={() => handleToggleMemberActive(m)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer disabled:opacity-50 ${
                                m.is_active
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                  : 'bg-stone-100 text-stone-600 border-stone-300'
                              }`}
                            >
                              {m.is_active ? (
                                <ToggleRight className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <ToggleLeft className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span>{m.is_active ? 'Active' : 'Inactive'}</span>
                            </button>
                          </td>
                          <td className="p-3.5 align-top whitespace-nowrap text-right">
                            <button
                              type="button"
                              disabled={busyMemberId === m.id}
                              onClick={() => handleDeleteMember(m)}
                              className="inline-flex items-center gap-1 bg-red-600 hover:bg-red-700 text-white font-semibold px-2.5 py-1.5 rounded-xl transition text-xs cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Delete</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: ASSETS LIBRARY */}
      {subTab === 'assets' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Add Asset Form */}
          <form
            onSubmit={handleAddAsset}
            className="lg:col-span-4 bg-white rounded-3xl border border-stone-200 shadow-xs p-5 space-y-4 text-xs"
          >
            <h4 className="font-bold font-serif-bn text-base text-stone-900 flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-emerald-800 shrink-0" />
              <span>নতুন পোস্টার ও ক্যাপশন যোগ করুন</span>
            </h4>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">
                Book Title (বইয়ের নাম) *
              </label>
              <input
                type="text"
                list="campaign-book-titles"
                required
                value={assetBookTitle}
                onChange={(e) => setAssetBookTitle(e.target.value)}
                placeholder="যেমন: শিমলায় সংকট"
                className="w-full border border-stone-300 rounded-xl px-3 py-2.5 outline-none focus:border-emerald-700 bg-white"
              />
              <datalist id="campaign-book-titles">
                {bookTitleSuggestions.map((title) => (
                  <option key={title} value={title} />
                ))}
              </datalist>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block font-semibold text-stone-700">
                  Asset Number (যেমন: 1–30) *
                </label>
                {suggestedNextAssetNumber && !assetNumber && (
                  <button
                    type="button"
                    onClick={() => setAssetNumber(suggestedNextAssetNumber)}
                    className="text-[11px] font-semibold text-emerald-800 hover:underline cursor-pointer"
                  >
                    পরবর্তী #{suggestedNextAssetNumber} বসান
                  </button>
                )}
              </div>
              <input
                type="number"
                min={1}
                required
                value={assetNumber}
                onChange={(e) => setAssetNumber(e.target.value)}
                placeholder={suggestedNextAssetNumber || '1'}
                className="w-full border border-stone-300 rounded-xl px-3 py-2.5 outline-none focus:border-emerald-700 bg-white tabular-nums"
              />
            </div>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">
                Poster Google Drive Link (URL) *
              </label>
              <input
                type="url"
                required
                value={assetDriveLink}
                onChange={(e) => setAssetDriveLink(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full border border-stone-300 rounded-xl px-3 py-2.5 outline-none focus:border-emerald-700 bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">
                Caption Google Drive Link (URL) *
              </label>
              <input
                type="url"
                required
                value={assetCaption}
                onChange={(e) => setAssetCaption(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full border border-stone-300 rounded-xl px-3 py-2.5 outline-none focus:border-emerald-700 bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={savingAsset}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold transition shadow-xs cursor-pointer disabled:opacity-60"
            >
              {savingAsset ? 'সংরক্ষণ হচ্ছে...' : 'Asset লাইব্রেরিতে যোগ করুন'}
            </button>
          </form>

          {/* Filterable Assets List */}
          <div className="lg:col-span-8 space-y-4">
            {/* Book Filter & Search Bar */}
            <div className="bg-white rounded-2xl border border-stone-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAssetBookFilter('All')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap tabular-nums ${
                    assetBookFilter === 'All'
                      ? 'bg-emerald-800 text-white'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  All ({assets.length})
                </button>
                {distinctBookTitles.map((title) => {
                  const count = assets.filter((a) => a.book_title === title).length;
                  return (
                    <button
                      key={title}
                      type="button"
                      onClick={() => setAssetBookFilter(title)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap tabular-nums ${
                        assetBookFilter === title
                          ? 'bg-emerald-800 text-white'
                          : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                      }`}
                    >
                      {title} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="relative shrink-0">
                <input
                  type="text"
                  value={assetSearch}
                  onChange={(e) => setAssetSearch(e.target.value)}
                  placeholder="বই বা নম্বর খুঁজুন..."
                  className="text-xs border border-stone-300 rounded-xl px-3 py-1.5 pl-8 outline-none focus:border-emerald-700 bg-white w-full sm:w-48"
                />
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2" />
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-stone-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-stone-50 text-stone-600 border-b border-stone-200 uppercase font-semibold">
                    <tr>
                      <th className="p-3.5">Book Title</th>
                      <th className="p-3.5 whitespace-nowrap">Asset #</th>
                      <th className="p-3.5 whitespace-nowrap">Poster</th>
                      <th className="p-3.5 whitespace-nowrap">Caption</th>
                      <th className="p-3.5 whitespace-nowrap text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-stone-700">
                    {loading && assets.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-8 text-center text-stone-400">
                          Assets লোড হচ্ছে...
                        </td>
                      </tr>
                    ) : filteredAssets.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-8 text-center text-stone-400">
                          কোনো Asset পাওয়া যায়নি।
                        </td>
                      </tr>
                    ) : (
                      filteredAssets.map((asset) => {
                        const captionUrl = normalizeDrivePreviewUrl(asset.caption_text);
                        const isValidCaptionUrl = /^https?:\/\//i.test(captionUrl);

                        return (
                          <tr key={asset.id} className="hover:bg-amber-50/30 transition">
                            <td className="p-3.5 align-top font-bold font-serif-bn text-stone-900 whitespace-nowrap">
                              {asset.book_title}
                            </td>
                            <td className="p-3.5 align-top whitespace-nowrap font-mono font-bold text-emerald-900 tabular-nums">
                              #{asset.asset_number}
                            </td>
                            <td className="p-3.5 align-top whitespace-nowrap">
                              <a
                                href={normalizeDrivePreviewUrl(asset.poster_drive_link)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-semibold transition text-[11px]"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" />
                                <span>Preview</span>
                              </a>
                            </td>
                            <td className="p-3.5 align-top whitespace-nowrap">
                              {isValidCaptionUrl ? (
                                <a
                                  href={captionUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-semibold transition text-[11px]"
                                >
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                  <span>Open Caption</span>
                                </a>
                              ) : (
                                <span className="text-stone-400">—</span>
                              )}
                            </td>
                            <td className="p-3.5 align-top whitespace-nowrap text-right">
                              <button
                                type="button"
                                disabled={busyAssetId === asset.id}
                                onClick={() => handleDeleteAsset(asset)}
                                className="inline-flex items-center gap-1 bg-red-600 hover:bg-red-700 text-white font-semibold px-2.5 py-1.5 rounded-xl transition text-xs cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                <span>Delete</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: DAILY ROUTINE GENERATOR & TRACKER */}
      {subTab === 'tasks' && (
        <div className="space-y-6">
          {/* Date Selector & Quick Auto-Assign Bar */}
          <div className="bg-white rounded-3xl border border-stone-200 shadow-xs p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-stone-100 pb-4">
              <div className="space-y-1">
                <h4 className="font-bold font-serif-bn text-base text-stone-900">
                  Generate Daily Task — দৈনিক টাস্ক তৈরি ও ট্র্যাকার
                </h4>
                <p className="text-xs text-stone-500">
                  তারিখ নির্বাচন করে ম্যানুয়ালি টাস্ক দিন অথবা এক ক্লিকে সকল Active সদস্যকে স্প্যাম-ফ্রি ইউনিক Asset অ্যাসাইন করুন।
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Task Date
                  </label>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="text-xs border border-stone-300 rounded-xl px-3 py-2 outline-none focus:border-emerald-700 bg-white font-medium tabular-nums"
                  />
                </div>

                <button
                  type="button"
                  disabled={autoAssigning || activeMembers.length === 0 || assets.length === 0}
                  onClick={handleAutoAssignSpamFree}
                  className="mt-4 sm:mt-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-xs transition shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <Shuffle className={`w-4 h-4 shrink-0 ${autoAssigning ? 'animate-spin' : ''}`} />
                  <span>
                    {autoAssigning
                      ? 'অ্যাসাইন হচ্ছে...'
                      : 'Auto-Assign Today (Spam-Free)'}
                  </span>
                </button>
              </div>
            </div>

            {/* Manual Generate Form */}
            <form
              onSubmit={handleGenerateTask}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end text-xs"
            >
              <div className="lg:col-span-3">
                <label className="block font-semibold text-stone-700 mb-1">
                  Team Member *
                </label>
                <select
                  required
                  value={taskMemberId}
                  onChange={(e) => handleSelectTaskMember(e.target.value)}
                  className="w-full border border-stone-300 rounded-xl px-3 py-2.5 outline-none focus:border-emerald-700 bg-white cursor-pointer"
                >
                  <option value="">সদস্য নির্বাচন করুন</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} {m.is_active ? '' : '(Inactive)'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-4">
                <label className="block font-semibold text-stone-700 mb-1">
                  Book Title &amp; Asset # *
                </label>
                <select
                  required
                  value={taskAssetId}
                  onChange={(e) => setTaskAssetId(e.target.value)}
                  className="w-full border border-stone-300 rounded-xl px-3 py-2.5 outline-none focus:border-emerald-700 bg-white cursor-pointer"
                >
                  <option value="">পোস্টার / Asset নির্বাচন করুন</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.book_title} — Asset #{a.asset_number}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3">
                <label className="block font-semibold text-stone-700 mb-1">
                  Facebook Group *
                </label>
                <input
                  type="text"
                  list="member-fb-groups"
                  required
                  value={taskGroup}
                  onChange={(e) => setTaskGroup(e.target.value)}
                  placeholder="গ্রুপের নাম লিখুন"
                  className="w-full border border-stone-300 rounded-xl px-3 py-2.5 outline-none focus:border-emerald-700 bg-white"
                />
                <datalist id="member-fb-groups">
                  {selectedMemberGroups.map((g) => (
                    <option key={g} value={g} />
                  ))}
                </datalist>
              </div>

              <div className="lg:col-span-2">
                <button
                  type="submit"
                  disabled={savingTask}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold transition shadow-xs cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {savingTask ? 'যোগ হচ্ছে...' : 'টাস্ক দিন'}
                </button>
              </div>
            </form>
          </div>

          {/* Tasks Table for Selected Date */}
          <div className="bg-white rounded-3xl border border-stone-200 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-stone-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-bold text-stone-800 tabular-nums">
                Tasks for {formatShortDate(selectedDate)} ({tasksForSelectedDate.length})
              </div>
              <div className="text-stone-500 tabular-nums">
                Done: <strong className="text-emerald-700">{doneCountForDate}</strong> · Pending:{' '}
                <strong className="text-amber-700">
                  {tasksForSelectedDate.length - doneCountForDate}
                </strong>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-stone-50 text-stone-600 border-b border-stone-200 uppercase font-semibold">
                  <tr>
                    <th className="p-3.5">Member Name</th>
                    <th className="p-3.5">Book Title &amp; Asset #</th>
                    <th className="p-3.5">Facebook Group</th>
                    <th className="p-3.5 whitespace-nowrap">Status</th>
                    <th className="p-3.5 whitespace-nowrap">Completed Timestamp</th>
                    <th className="p-3.5 whitespace-nowrap text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-stone-700">
                  {loading && tasks.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-stone-400">
                        টাস্ক লোড হচ্ছে...
                      </td>
                    </tr>
                  ) : tasksForSelectedDate.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-stone-400">
                        {formatShortDate(selectedDate)} তারিখে কোনো টাস্ক অ্যাসাইন করা হয়নি।
                      </td>
                    </tr>
                  ) : (
                    tasksForSelectedDate.map((task) => {
                      const member = memberById.get(task.member_id);
                      const asset = assetById.get(task.asset_id);
                      const isDone = (task.status || '').trim().toLowerCase() === 'done';

                      return (
                        <tr key={task.id} className="hover:bg-amber-50/30 transition">
                          <td className="p-3.5 align-top font-bold text-stone-900 whitespace-nowrap">
                            {member ? (
                              <span>{member.name}</span>
                            ) : (
                              <span className="text-stone-400 italic">Removed Member</span>
                            )}
                          </td>
                          <td className="p-3.5 align-top whitespace-nowrap">
                            {asset ? (
                              <div className="flex items-center gap-2">
                                <span className="font-bold font-serif-bn text-stone-900">
                                  {asset.book_title}
                                </span>
                                <span className="font-mono font-bold text-emerald-900 tabular-nums">
                                  #{asset.asset_number}
                                </span>
                                {asset.poster_drive_link && (
                                  <a
                                    href={normalizeDrivePreviewUrl(asset.poster_drive_link)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Poster Preview"
                                    className="text-amber-800 hover:text-emerald-800"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </a>
                                )}
                              </div>
                            ) : (
                              <span className="text-stone-400 italic">Removed Asset</span>
                            )}
                          </td>
                          <td className="p-3.5 align-top text-stone-800 font-medium">
                            {task.facebook_group || '—'}
                          </td>
                          <td className="p-3.5 align-top whitespace-nowrap">
                            <button
                              type="button"
                              disabled={busyTaskId === task.id}
                              onClick={() => handleToggleTaskStatus(task)}
                              title="স্ট্যাটাস পরিবর্তন করতে ক্লিক করুন"
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer disabled:opacity-50 ${
                                isDone
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                  : 'bg-amber-100 text-amber-800 border-amber-300'
                              }`}
                            >
                              {isDone ? (
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                              ) : (
                                <Clock className="w-3 h-3 shrink-0" />
                              )}
                              <span>{isDone ? 'Done' : 'Pending'}</span>
                            </button>
                          </td>
                          <td className="p-3.5 align-top whitespace-nowrap text-stone-600 tabular-nums">
                            {isDone ? formatDateTime(task.completed_at) : '—'}
                          </td>
                          <td className="p-3.5 align-top whitespace-nowrap text-right">
                            <button
                              type="button"
                              disabled={busyTaskId === task.id}
                              onClick={() => handleDeleteTask(task)}
                              className="inline-flex items-center gap-1 bg-red-600 hover:bg-red-700 text-white font-semibold px-2.5 py-1.5 rounded-xl transition text-xs cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Delete</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
