'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar as CalendarIcon,
  CalendarPlus,
  LayoutGrid,
  MapPin,
  Clock,
  ChevronLeft,
  ChevronRight,
  Search,
  Users,
  ArrowRight,
  Plus,
  Check,
  Star,
  Bookmark,
  X,
} from 'lucide-react';
import LoadMoreButton from '../../components/LoadMoreButton';
import { useToast } from '../../components/ToastProvider';
import { downloadEventIcs } from '../../utils/exportIcs';
import { getImageUrl } from '../../utils/getImageUrl';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';
const PAGE_LIMIT = 9;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const getEventDateObj = (event) => {
  const raw =
    event.eventDate ||
    event.date ||
    event.startDate ||
    event.startTime ||
    event.dateTime ||
    event.scheduledAt ||
    event.eventDetails?.date ||
    event.eventDetails?.startDate ||
    event.createdAt;

  if (!raw) return new Date();

  // Handle "YYYY-MM-DD" strings safely in local timezone (avoids UTC shift)
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    const [y, m, d] = raw.trim().split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? new Date() : d;
};

const toDateKey = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatSelectedDayLabel = (dateKey) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

export default function EventsPage() {
  const toast = useToast();

  const [events, setEvents] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'calendar'
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Logged-in user & bookmarks state
  const [currentUserId, setCurrentUserId] = useState('');
  const [bookmarkedIds, setBookmarkedIds] = useState([]);

  // Calendar navigation state
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDayKey, setSelectedDayKey] = useState(() => toDateKey(new Date()));

  useEffect(() => {
    const rawUser =
      typeof window !== 'undefined' ? localStorage.getItem('user') : null;
    if (rawUser) {
      try {
        const parsed = JSON.parse(rawUser);
        setCurrentUserId(String(parsed._id || parsed.id || ''));
        if (Array.isArray(parsed.bookmarks)) {
          setBookmarkedIds(parsed.bookmarks.map((b) => String(b._id || b)));
        }
      } catch {
        // ignore invalid localStorage data
      }
    }
  }, []);

  // Debounce search input for backend queries
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const getHeaders = () => {
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const fetchEvents = useCallback(
    async (targetPage = 1, append = false) => {
      try {
        if (append) setLoadingMore(true);
        else setLoading(true);

        const headers = getHeaders();
        const params = new URLSearchParams({
          category: 'Event',
          page: String(targetPage),
          limit: String(PAGE_LIMIT),
        });
        if (debouncedSearch) params.set('search', debouncedSearch);

        // On page 1, also pull from /events in parallel for backward compatibility
        const requests = [
          fetch(`${API_BASE}/posts?${params.toString()}`, {
            credentials: 'include',
            headers,
          }),
        ];
        if (!append && targetPage === 1) {
          requests.push(
            fetch(`${API_BASE}/events`, { credentials: 'include', headers })
          );
        }

        const results = await Promise.allSettled(requests);
        const postsRes = results[0];
        const eventsRes = results[1];

        let collected = [];
        let nextHasMore = false;
        let nextTotal = 0;

        // 1. Paginated event posts from /api/v1/posts
        if (postsRes.status === 'fulfilled' && postsRes.value.ok) {
          const data = await postsRes.value.json();
          const allPosts = Array.isArray(data?.posts)
            ? data.posts
            : Array.isArray(data?.data)
            ? data.data
            : Array.isArray(data)
            ? data
            : [];

          collected = [...collected, ...allPosts];
          nextHasMore = Boolean(data?.hasMore);
          nextTotal =
            typeof data?.total === 'number' ? data.total : allPosts.length;
        }

        // 2. Legacy /api/v1/events endpoint (page 1 only)
        if (eventsRes && eventsRes.status === 'fulfilled' && eventsRes.value.ok) {
          const data = await eventsRes.value.json();
          const list = Array.isArray(data?.events)
            ? data.events
            : Array.isArray(data?.data)
            ? data.data
            : Array.isArray(data)
            ? data
            : [];
          collected = [...collected, ...list];
        }

        setEvents((prev) => {
          const base = append ? prev : [];
          const uniqueMap = new Map();
          [...base, ...collected].forEach((item) => {
            const id = item._id || item.id;
            if (id && !uniqueMap.has(String(id))) {
              uniqueMap.set(String(id), item);
            }
          });
          const merged = Array.from(uniqueMap.values());
          merged.sort(
            (a, b) => getEventDateObj(a).getTime() - getEventDateObj(b).getTime()
          );
          return merged;
        });

        setPage(targetPage);
        setHasMore(nextHasMore);
        setTotal((prev) => (append ? Math.max(prev, nextTotal) : nextTotal));
      } catch {
        toast.error('Could not load local events.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [debouncedSearch]
  );

  useEffect(() => {
    fetchEvents(1, false);
  }, [fetchEvents]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return events;
    return events.filter((e) =>
      [
        e.title,
        e.content,
        e.location,
        e.city,
        e.community?.name,
        e.community?.cityOrVillage,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [events, searchQuery]);

  // Group events by YYYY-MM-DD for calendar lookup
  const eventsByDay = useMemo(() => {
    const map = {};
    filteredEvents.forEach((ev) => {
      const key = toDateKey(getEventDateObj(ev));
      if (!map[key]) map[key] = [];
      map[key].push(ev);
    });
    return map;
  }, [filteredEvents]);

  // Build calendar grid cells for currentMonth
  const calendarCells = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const key = toDateKey(date);
      cells.push({
        day,
        date,
        key,
        dayEvents: eventsByDay[key] || [],
      });
    }
    return cells;
  }, [currentMonth, eventsByDay]);

  const monthLabel = currentMonth.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const todayKey = toDateKey(new Date());
  const selectedDayEvents = eventsByDay[selectedDayKey] || [];

  const handleAddToCalendar = (ev) => {
    try {
      downloadEventIcs(ev);
      toast.success(`Downloaded calendar invite for "${ev.title || 'Event'}"`);
    } catch {
      toast.error('Could not generate calendar file.');
    }
  };

  const handleRsvp = async (eventId, status) => {
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!token) {
      toast.error('Please sign in to RSVP for events.');
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/posts/${eventId}/rsvp`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'RSVP failed');

      setEvents((prev) =>
        prev.map((ev) =>
          String(ev._id || ev.id) === String(eventId)
            ? { ...ev, rsvps: data.rsvps }
            : ev
        )
      );

      toast.success(
        data.rsvpStatus
          ? `Marked as ${data.rsvpStatus === 'going' ? 'Going' : 'Interested'}!`
          : 'RSVP removed.'
      );
    } catch (err) {
      toast.error(err.message || 'Could not update RSVP.');
    }
  };

  const handleToggleBookmark = async (postId) => {
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!token) {
      toast.error('Please sign in to save bookmarks.');
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/users/me/bookmarks/${postId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getHeaders(),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Bookmark failed');

      const nextIds = Array.isArray(data.bookmarks)
        ? data.bookmarks.map((b) => String(b._id || b))
        : [];
      setBookmarkedIds(nextIds);

      const rawUser = localStorage.getItem('user');
      if (rawUser) {
        try {
          const parsed = JSON.parse(rawUser);
          localStorage.setItem(
            'user',
            JSON.stringify({ ...parsed, bookmarks: nextIds })
          );
        } catch {
          // ignore
        }
      }

      toast.success(
        data.bookmarked ? 'Saved to bookmarks!' : 'Removed from bookmarks.'
      );
    } catch (err) {
      toast.error(err.message || 'Could not update bookmark.');
    }
  };

  const renderEventCard = (ev) => {
    const eventId = String(ev._id || ev.id);
    const d = getEventDateObj(ev);
    const imageUrl = getImageUrl(ev.imageUrl || ev.image);
    const location =
      ev.location || ev.city || ev.community?.cityOrVillage || 'Local Hub';

    const goingList = ev.rsvps?.going || [];
    const interestedList = ev.rsvps?.interested || [];
    const isGoing =
      currentUserId &&
      goingList.some((id) => String(id?._id || id) === currentUserId);
    const isInterested =
      currentUserId &&
      interestedList.some((id) => String(id?._id || id) === currentUserId);
    const isSaved = bookmarkedIds.includes(eventId);

    return (
      <article
        key={eventId}
        className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md"
      >
        <div>
          <div className="flex items-start justify-between gap-3">
            <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <span className="text-[10px] font-bold uppercase leading-none">
                {d.toLocaleDateString('en-IN', { month: 'short' })}
              </span>
              <span className="mt-0.5 text-lg font-extrabold leading-none">
                {d.getDate()}
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleAddToCalendar(ev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 transition hover:bg-blue-100"
              title="Download .ics file for Google, Apple, or Outlook Calendar"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              Add to Calendar
            </button>
          </div>

          <Link href={`/posts/${eventId}`} className="block">
            <h3 className="mt-3 text-base font-bold text-slate-900 hover:text-blue-700">
              {ev.title || 'Community Event'}
            </h3>
          </Link>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
            {ev.content || ev.description}
          </p>

          {imageUrl && (
            <Link href={`/posts/${eventId}`} className="block">
              <img
                src={imageUrl}
                alt={ev.title || 'Event banner'}
                className="mt-3 h-36 w-full rounded-xl object-cover"
              />
            </Link>
          )}

          {/* RSVP & Bookmark Actions */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleRsvp(eventId, 'going')}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                isGoing
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 hover:text-emerald-700'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              Going ({goingList.length})
            </button>

            <button
              type="button"
              onClick={() => handleRsvp(eventId, 'interested')}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                isInterested
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300 hover:text-blue-700'
              }`}
            >
              <Star className="h-3.5 w-3.5" />
              Interested ({interestedList.length})
            </button>

            <button
              type="button"
              onClick={() => handleToggleBookmark(eventId)}
              aria-label={isSaved ? 'Remove bookmark' : 'Save event'}
              className={`ml-auto inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                isSaved
                  ? 'border-amber-400 bg-amber-50 text-amber-700'
                  : 'border-slate-200 bg-white text-slate-500 hover:border-amber-300 hover:text-amber-600'
              }`}
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${isSaved ? 'fill-amber-500' : ''}`}
              />
              {isSaved ? 'Saved' : 'Save'}
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-blue-500" />
              {d.toLocaleTimeString('en-IN', {
                hour: 'numeric',
                minute: '2-digit',
              })}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-blue-500" />
              {location}
            </span>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="inline-flex items-center gap-1 text-[11px]">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              {goingList.length + interestedList.length || ev.likes?.length || 0}{' '}
              responding
            </span>
            <Link
              href={`/posts/${eventId}`}
              className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
            >
              View Details <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Banner */}
      <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-sky-600 py-10 text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
              <CalendarIcon className="h-3.5 w-3.5" />
              Local Calendar
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              Hometown Events
            </h1>
            <p className="mt-1 text-sm text-blue-100">
              Browse upcoming gatherings, RSVP, bookmark favorites, and save events directly to your calendar.
            </p>
          </div>
          <Link
            href="/create"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-blue-700 shadow-sm transition hover:bg-blue-50"
          >
            <Plus className="h-4 w-4" />
            Host an Event
          </Link>
        </div>
      </div>

      <div className="mx-auto mt-6 max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Controls Bar: Search + View Toggle */}
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events by title or location..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Grid / Calendar Toggle */}
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                viewMode === 'grid'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Grid View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                viewMode === 'calendar'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarIcon className="h-3.5 w-3.5" />
              Calendar View
            </button>
          </div>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : viewMode === 'grid' ? (
          /* GRID VIEW */
          filteredEvents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-blue-200 bg-white px-6 py-16 text-center">
              <CalendarIcon className="mx-auto h-10 w-10 text-blue-300" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                No events found
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Be the first to share an upcoming event with your community.
              </p>
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredEvents.map(renderEventCard)}
              </div>

              <LoadMoreButton
                hasMore={hasMore}
                loadingMore={loadingMore}
                loadedCount={events.length}
                totalCount={total}
                onClick={() => fetchEvents(page + 1, true)}
              />
            </>
          )
        ) : (
          /* CALENDAR VIEW */
          <div className="space-y-6">
            <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-sm sm:p-6">
              {/* Calendar Header */}
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">{monthLabel}</h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      setCurrentMonth(
                        new Date(now.getFullYear(), now.getMonth(), 1)
                      );
                      setSelectedDayKey(toDateKey(now));
                    }}
                    className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() =>
                      setCurrentMonth(
                        (prev) =>
                          new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                      )
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() =>
                      setCurrentMonth(
                        (prev) =>
                          new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                      )
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Weekday Labels */}
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold uppercase tracking-wide text-slate-400">
                {WEEKDAYS.map((day) => (
                  <div key={day} className="py-2">
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-1.5">
                {calendarCells.map((cell, idx) => {
                  if (!cell) {
                    return <div key={`empty-${idx}`} className="h-16 sm:h-24" />;
                  }

                  const isToday = cell.key === todayKey;
                  const isSelected = cell.key === selectedDayKey;
                  const hasEvents = cell.dayEvents.length > 0;

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() => setSelectedDayKey(cell.key)}
                      className={`flex h-16 flex-col items-start justify-between rounded-xl border p-1.5 text-left transition sm:h-24 sm:p-2 ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                          : isToday
                          ? 'border-blue-300 bg-blue-50/30'
                          : 'border-slate-100 bg-slate-50/40 hover:border-blue-200 hover:bg-white'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                          isToday
                            ? 'bg-blue-600 text-white'
                            : isSelected
                            ? 'text-blue-700'
                            : 'text-slate-700'
                        }`}
                      >
                        {cell.day}
                      </span>

                      {hasEvents && (
                        <div className="w-full space-y-0.5 overflow-hidden">
                          <div className="hidden space-y-0.5 sm:block">
                            {cell.dayEvents.slice(0, 2).map((ev) => (
                              <div
                                key={ev._id || ev.id}
                                className="truncate rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white"
                              >
                                {ev.title || 'Event'}
                              </div>
                            ))}
                            {cell.dayEvents.length > 2 && (
                              <div className="text-[10px] font-semibold text-blue-600">
                                +{cell.dayEvents.length - 2} more
                              </div>
                            )}
                          </div>
                          <div className="flex gap-1 sm:hidden">
                            {cell.dayEvents.slice(0, 3).map((ev) => (
                              <span
                                key={ev._id || ev.id}
                                className="h-1.5 w-1.5 rounded-full bg-blue-600"
                              />
                            ))}
                          </div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Day Events List */}
            <div>
              <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-700">
                Events on {formatSelectedDayLabel(selectedDayKey)} (
                {selectedDayEvents.length})
              </h3>

              {selectedDayEvents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                  No events scheduled for this day. Pick another highlighted date on the calendar.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {selectedDayEvents.map(renderEventCard)}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}