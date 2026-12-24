'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  MapPin,
  Users,
  Star,
  CheckCircle2,
  Share2,
  Building2,
  Clock,
} from 'lucide-react';
import PageHero from '../../components/PageHero';
import PageToolbar from '../../components/PageToolbar';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

export default function CommunityEventsPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'going' | 'interested'
  const [rsvpLoading, setRsvpLoading] = useState({});
  const [copiedId, setCopiedId] = useState(null);
  const [currentUserId, setCurrentUserId] = useState('');

  useEffect(() => {
    try {
      const storedUser = localStorage.getItem('user');
      if (storedUser) {
        const parsed = JSON.parse(storedUser);
        setCurrentUserId(String(parsed?._id || parsed?.id || ''));
      }
    } catch {
      // ignore parse errors
    }
  }, []);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetch(`${API_BASE}/posts/events`, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) throw new Error('Failed to load community events');
      const data = await res.json();
      setEvents(Array.isArray(data?.events) ? data.events : []);
    } catch (err) {
      setError(err.message || 'Something went wrong while fetching events.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const getRsvpLists = (ev) => {
    const going = (ev?.eventDetails?.going || ev?.rsvps?.going || []).map(String);
    const interested = (ev?.eventDetails?.interested || ev?.rsvps?.interested || []).map(String);
    return { going, interested };
  };

  const handleRsvp = async (postId, status) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!token && !currentUserId) {
      alert('Please sign in to RSVP for events.');
      return;
    }

    setRsvpLoading((prev) => ({ ...prev, [`${postId}-${status}`]: true }));
    try {
      const res = await fetch(`${API_BASE}/posts/${postId}/rsvp`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ status }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.message || 'Could not update RSVP');
      }

      const data = await res.json();
      const updatedGoing = (data?.eventDetails?.going || data?.rsvps?.going || []).map(String);
      const updatedInterested = (
        data?.eventDetails?.interested ||
        data?.rsvps?.interested ||
        []
      ).map(String);

      setEvents((prev) =>
        prev.map((ev) =>
          ev._id === postId
            ? {
                ...ev,
                eventDetails: {
                  ...(ev.eventDetails || {}),
                  going: updatedGoing,
                  interested: updatedInterested,
                },
                rsvps: {
                  going: updatedGoing,
                  interested: updatedInterested,
                },
              }
            : ev
        )
      );
    } catch (err) {
      alert(err.message || 'Failed to update RSVP. Please try again.');
    } finally {
      setRsvpLoading((prev) => ({ ...prev, [`${postId}-${status}`]: false }));
    }
  };

  const handleShare = (ev) => {
    const url = `${window.location.origin}/events#${ev._id}`;
    navigator.clipboard?.writeText(url);
    setCopiedId(ev._id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const stats = useMemo(() => {
    let goingTotal = 0;
    let interestedTotal = 0;
    events.forEach((ev) => {
      const { going, interested } = getRsvpLists(ev);
      if (currentUserId && going.includes(currentUserId)) goingTotal += 1;
      if (currentUserId && interested.includes(currentUserId)) interestedTotal += 1;
    });
    return { total: events.length, goingTotal, interestedTotal };
  }, [events, currentUserId]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      const { going, interested } = getRsvpLists(ev);

      if (activeFilter === 'going' && (!currentUserId || !going.includes(currentUserId))) {
        return false;
      }
      if (
        activeFilter === 'interested' &&
        (!currentUserId || !interested.includes(currentUserId))
      ) {
        return false;
      }

      if (!q) return true;
      const haystack = [
        ev.title,
        ev.content,
        ev.eventDetails?.location,
        ev.community?.name,
        ev.community?.cityOrVillage,
        ev.author?.name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [events, searchQuery, activeFilter, currentUserId]);

  const formatDate = (dateStr) => {
    if (!dateStr) return 'Recently posted';
    try {
      return new Date(dateStr).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return 'Recently posted';
    }
  };

  const getImageUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    const serverOrigin = API_BASE.replace(/\/api\/v1\/?$/, '');
    return `${serverOrigin}${url.startsWith('/') ? '' : '/'}${url}`;
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <PageHero
        badge="Local Schedule"
        icon={Calendar}
        title="Community Events"
        subtitle="Browse local meetups, alumni gatherings, cultural launches, and neighborhood activities across approved communities."
        stats={[
          { label: 'Events', value: stats.total },
          { label: 'Going', value: stats.goingTotal },
          { label: 'Interested', value: stats.interestedTotal },
        ]}
      />

      <div className="mx-auto mt-6 max-w-6xl px-4 sm:px-6 lg:px-8">
        <PageToolbar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search by event name, venue, city, or community..."
          activeTab={activeFilter}
          onTabChange={setActiveFilter}
          tabs={[
            { id: 'all', label: 'All Events' },
            { id: 'going', label: 'Going' },
            { id: 'interested', label: 'Interested' },
          ]}
        />

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white"
              >
                <div className="h-44 animate-pulse bg-blue-50" />
                <div className="space-y-3 p-5">
                  <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
                  <div className="h-5 w-3/4 animate-pulse rounded bg-slate-100" />
                  <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                  <div className="h-9 w-full animate-pulse rounded-lg bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 bg-white px-6 py-16 text-center">
            <Calendar className="mx-auto h-10 w-10 text-blue-300" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">No events found</h3>
            <p className="mt-1 text-sm text-slate-500">
              {searchQuery || activeFilter !== 'all'
                ? 'Try clearing your search or switching the filter tab.'
                : 'There are no upcoming community events posted yet.'}
            </p>
            {(searchQuery || activeFilter !== 'all') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setActiveFilter('all');
                }}
                className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredEvents.map((ev) => {
              const { going, interested } = getRsvpLists(ev);
              const isGoing = currentUserId && going.includes(currentUserId);
              const isInterested = currentUserId && interested.includes(currentUserId);
              const imgSrc = getImageUrl(ev.imageUrl);
              const city = ev.community?.cityOrVillage || ev.community?.city || '';
              const dateText = ev.eventDetails?.date || '';
              const locationText = ev.eventDetails?.location || '';
              const initials = (ev.author?.name || 'U')
                .split(' ')
                .map((w) => w[0])
                .slice(0, 2)
                .join('')
                .toUpperCase();

              return (
                <article
                  key={ev._id}
                  id={ev._id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-blue-200 hover:shadow-md"
                >
                  {/* Cover Image / Soft Blue Fallback */}
                  <div className="relative h-44 w-full overflow-hidden border-b border-blue-100 bg-gradient-to-br from-blue-50 to-sky-50">
                    {imgSrc ? (
                      <img
                        src={imgSrc}
                        alt={ev.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center p-4">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-100 bg-white shadow-sm">
                          <Calendar className="h-5 w-5 text-blue-600" />
                        </div>
                        <span className="mt-2 text-[11px] font-medium uppercase tracking-wider text-blue-700/80">
                          Community Event
                        </span>
                      </div>
                    )}

                    <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/95 px-2.5 py-1 text-xs font-medium text-slate-700 shadow-sm backdrop-blur-sm">
                      <Building2 className="h-3.5 w-3.5 text-blue-600" />
                      <span className="max-w-[150px] truncate">
                        {ev.community?.name || 'Community'}
                      </span>
                    </div>

                    <button
                      onClick={() => handleShare(ev)}
                      title="Copy event link"
                      className="absolute right-3 top-3 rounded-full border border-slate-200/80 bg-white/95 p-1.5 text-slate-600 shadow-sm backdrop-blur-sm transition hover:bg-white hover:text-blue-600"
                    >
                      {copiedId === ev._id ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Share2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  {/* Card Body */}
                  <div className="flex flex-1 flex-col p-5">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs text-slate-500">
                      <Clock className="h-3.5 w-3.5 text-blue-500" />
                      <span>{dateText || formatDate(ev.createdAt)}</span>
                      {city && (
                        <>
                          <span>·</span>
                          <span>{city}</span>
                        </>
                      )}
                    </div>

                    <h2 className="text-base font-semibold text-slate-900 line-clamp-1">
                      {ev.title}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500 line-clamp-2">{ev.content}</p>

                    <div className="mt-4 flex items-center gap-2 rounded-lg bg-blue-50/60 px-3 py-2 text-xs text-slate-700">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                      <span className="truncate">
                        {locationText || city || 'Venue to be announced'}
                      </span>
                    </div>

                    <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-blue-500" />
                        {going.length} Going · {interested.length} Interested
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-50 text-[10px] font-semibold text-blue-700">
                          {initials}
                        </span>
                        <span className="max-w-[100px] truncate text-slate-600">
                          {ev.author?.name || 'Organizer'}
                        </span>
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                      <button
                        disabled={rsvpLoading[`${ev._id}-going`]}
                        onClick={() => handleRsvp(ev._id, 'going')}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                          isGoing
                            ? 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-700'
                        } disabled:opacity-60`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Going
                        <span
                          className={`ml-0.5 rounded px-1.5 py-0.5 text-[11px] ${
                            isGoing ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {going.length}
                        </span>
                      </button>

                      <button
                        disabled={rsvpLoading[`${ev._id}-interested`]}
                        onClick={() => handleRsvp(ev._id, 'interested')}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                          isInterested
                            ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-700'
                        } disabled:opacity-60`}
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            isInterested ? 'fill-blue-600 text-blue-600' : ''
                          }`}
                        />
                        Interested
                        <span
                          className={`ml-0.5 rounded px-1.5 py-0.5 text-[11px] ${
                            isInterested
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {interested.length}
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}