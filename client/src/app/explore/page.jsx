'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Sparkles,
  Heart,
  MessageSquare,
  Bookmark,
  Calendar,
  CalendarPlus,
  Store,
  MapPin,
  Clock,
  Check,
  Star,
  ArrowRight,
  X,
} from 'lucide-react';
import PageHero from '../../components/PageHero';
import LoadMoreButton from '../../components/LoadMoreButton';
import { useToast } from '../../components/ToastProvider';
import { downloadEventIcs } from '../../utils/exportIcs';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';
const SERVER_BASE = API_BASE.replace('/api/v1', '');
const PAGE_LIMIT = 9;

const CATEGORIES = [
  { label: 'All', value: '' },
  { label: 'General', value: 'General' },
  { label: 'Event', value: 'Event' },
  { label: 'Local Business', value: 'Local Business' },
  { label: 'News', value: 'News' },
  { label: 'Question', value: 'Question' },
  { label: 'Alert', value: 'Alert' },
];

const getImageUrl = (raw) => {
  if (!raw) return null;
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  return `${SERVER_BASE}${raw.startsWith('/') ? '' : '/'}${raw}`;
};

const formatDate = (dateStr) => {
  if (!dateStr) return 'Recently';
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'Recently';
  }
};

export default function ExplorePage() {
  const toast = useToast();

  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [currentUserId, setCurrentUserId] = useState('');
  const [bookmarkedIds, setBookmarkedIds] = useState([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem('user');
      if (raw) {
        const parsed = JSON.parse(raw);
        setCurrentUserId(String(parsed?._id || parsed?.id || ''));
        if (Array.isArray(parsed?.bookmarks)) {
          setBookmarkedIds(parsed.bookmarks.map((b) => String(b?._id || b)));
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const getHeaders = () => {
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const fetchPosts = useCallback(
    async (targetPage = 1, append = false) => {
      try {
        if (append) setLoadingMore(true);
        else setLoading(true);

        const params = new URLSearchParams({
          page: String(targetPage),
          limit: String(PAGE_LIMIT),
        });
        if (selectedCategory) params.set('category', selectedCategory);
        if (debouncedSearch) params.set('search', debouncedSearch);

        const res = await fetch(`${API_BASE}/posts?${params.toString()}`, {
          credentials: 'include',
          headers: getHeaders(),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.message || 'Failed to fetch posts');
        }

        const list = Array.isArray(data?.posts)
          ? data.posts
          : Array.isArray(data)
          ? data
          : [];

        setPosts((prev) => {
          if (!append) return list;
          const seen = new Set(prev.map((p) => String(p._id || p.id)));
          const uniqueNew = list.filter((p) => !seen.has(String(p._id || p.id)));
          return [...prev, ...uniqueNew];
        });

        setPage(data.page || targetPage);
        setHasMore(Boolean(data.hasMore));
        setTotal(typeof data.total === 'number' ? data.total : list.length);
      } catch (err) {
        toast.error(err.message || 'Could not load community posts.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [selectedCategory, debouncedSearch]
  );

  useEffect(() => {
    fetchPosts(1, false);
  }, [fetchPosts]);

  const handleToggleLike = async (postId) => {
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!token) {
      toast.error('Please sign in to like posts.');
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/posts/${postId}/like`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || 'Could not update like');

      setPosts((prev) =>
        prev.map((p) =>
          String(p._id || p.id) === String(postId)
            ? { ...p, likes: data.post?.likes || p.likes }
            : p
        )
      );
    } catch (err) {
      toast.error(err.message || 'Like update failed.');
    }
  };

  const handleToggleBookmark = async (postId) => {
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!token) {
      toast.error('Please sign in to save posts.');
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/users/me/bookmarks/${postId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || 'Bookmark update failed');

      const nextIds = Array.isArray(data.bookmarks)
        ? data.bookmarks.map((b) => String(b?._id || b))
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
        data.bookmarked ? 'Saved to bookmarks' : 'Removed from saved'
      );
    } catch (err) {
      toast.error(err.message || 'Could not update bookmark.');
    }
  };

  const handleRsvp = async (postId, status) => {
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!token) {
      toast.error('Please sign in to RSVP.');
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/posts/${postId}/rsvp`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || 'RSVP update failed');

      setPosts((prev) =>
        prev.map((p) =>
          String(p._id || p.id) === String(postId)
            ? { ...p, rsvps: data.rsvps }
            : p
        )
      );

      toast.success(
        data.rsvpStatus
          ? `Marked as ${data.rsvpStatus === 'going' ? 'Going' : 'Interested'}`
          : 'RSVP removed'
      );
    } catch (err) {
      toast.error(err.message || 'Could not update RSVP.');
    }
  };

  const handleAddToCalendar = (ev) => {
    try {
      downloadEventIcs(ev);
      toast.success(`Downloaded invite for "${ev.title || 'Event'}"`);
    } catch {
      toast.error('Could not generate calendar file.');
    }
  };

  const getCategoryBadge = (cat) => {
    const c = (cat || 'General').toLowerCase();
    if (c.includes('event'))
      return {
        label: cat || 'Event',
        icon: Calendar,
        cls: 'border-sky-200 bg-sky-50 text-sky-700',
      };
    if (c.includes('business'))
      return {
        label: cat || 'Local Business',
        icon: Store,
        cls: 'border-indigo-200 bg-indigo-50 text-indigo-700',
      };
    if (c.includes('alert'))
      return {
        label: cat || 'Alert',
        icon: Sparkles,
        cls: 'border-rose-200 bg-rose-50 text-rose-700',
      };
    return {
      label: cat || 'General',
      icon: MessageSquare,
      cls: 'border-blue-200 bg-blue-50 text-blue-700',
    };
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <PageHero
        badge="Discover Your Neighborhood"
        icon={Sparkles}
        title="Explore Hometown Hub"
        subtitle="Browse local announcements, upcoming events, neighborhood questions, and trusted businesses."
      />

      <div className="relative z-10 mx-auto mt-6 max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Search & Filter Controls */}
        <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-sm sm:p-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search posts, events, or locations..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="absolute right-3 top-2.5 rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.value;
              return (
                <button
                  key={cat.label}
                  type="button"
                  onClick={() => setSelectedCategory(cat.value)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Feed Grid */}
        <div className="mt-6">
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-blue-200 bg-white px-6 py-16 text-center">
              <Search className="mx-auto h-10 w-10 text-blue-300" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                No matching posts found
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Try clearing your search or choosing a different category.
              </p>
              {(selectedCategory || searchInput) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('');
                    setSearchInput('');
                  }}
                  className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {posts.map((post) => {
                  const postId = String(post._id || post.id);
                  const categoryVal = post.category || post.type || 'General';
                  const badge = getCategoryBadge(categoryVal);
                  const BadgeIcon = badge.icon;
                  const imageUrl = getImageUrl(post.image || post.imageUrl);
                  const isEvent =
                    categoryVal.toLowerCase().includes('event') ||
                    Boolean(post.eventDate);
                  const isSaved = bookmarkedIds.includes(postId);

                  const likesList = Array.isArray(post.likes) ? post.likes : [];
                  const isLiked =
                    currentUserId &&
                    likesList.some(
                      (id) => String(id?._id || id) === currentUserId
                    );

                  const goingList = post.rsvps?.going || [];
                  const interestedList = post.rsvps?.interested || [];
                  const isGoing =
                    currentUserId &&
                    goingList.some(
                      (id) => String(id?._id || id) === currentUserId
                    );
                  const isInterested =
                    currentUserId &&
                    interestedList.some(
                      (id) => String(id?._id || id) === currentUserId
                    );

                  return (
                    <article
                      key={postId}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md"
                    >
                      <div>
                        {/* Header Row */}
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                          >
                            <BadgeIcon className="h-3 w-3" />
                            {badge.label}
                          </span>

                          <div className="flex items-center gap-1.5">
                            {isEvent && (
                              <button
                                type="button"
                                onClick={() => handleAddToCalendar(post)}
                                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                                title="Add to calendar (.ics)"
                              >
                                <CalendarPlus className="h-3.5 w-3.5" />
                                .ics
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleToggleBookmark(postId)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                                isSaved
                                  ? 'border-amber-400 bg-amber-50 text-amber-700'
                                  : 'border-slate-200 bg-white text-slate-500 hover:border-amber-300 hover:text-amber-600'
                              }`}
                              aria-label={isSaved ? 'Remove bookmark' : 'Save post'}
                            >
                              <Bookmark
                                className={`h-3.5 w-3.5 ${
                                  isSaved ? 'fill-amber-500' : ''
                                }`}
                              />
                            </button>
                          </div>
                        </div>

                        {/* Cover Image (linked) */}
                        {imageUrl && (
                          <Link href={`/posts/${postId}`} className="block">
                            <img
                              src={imageUrl}
                              alt={post.title || 'Post image'}
                              className="mt-3 h-40 w-full rounded-xl border border-slate-100 object-cover transition hover:opacity-95"
                            />
                          </Link>
                        )}

                        {/* Title (linked) */}
                        <Link href={`/posts/${postId}`} className="block">
                          <h3 className="mt-3 text-base font-bold text-slate-900 transition hover:text-blue-700">
                            {post.title || 'Community Post'}
                          </h3>
                        </Link>
                        <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-600">
                          {post.content || post.description}
                        </p>

                        {/* Meta info */}
                        <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                          {post.community?.name && (
                            <Link
                              href={`/communities/${
                                post.community?._id || post.community
                              }`}
                              className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline"
                            >
                              <MapPin className="h-3 w-3" />
                              {post.community.name}
                            </Link>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatDate(post.eventDate || post.createdAt)}
                          </span>
                        </div>

                        {/* RSVP Controls for Events */}
                        {isEvent && (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleRsvp(postId, 'going')}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                                isGoing
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300'
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" />
                              Going ({goingList.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRsvp(postId, 'interested')}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                                isInterested
                                  ? 'border-blue-600 bg-blue-600 text-white'
                                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300'
                              }`}
                            >
                              <Star className="h-3.5 w-3.5" />
                              Interested ({interestedList.length})
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Footer Actions */}
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleToggleLike(postId)}
                            className={`inline-flex items-center gap-1 font-medium transition ${
                              isLiked
                                ? 'text-rose-600'
                                : 'text-slate-500 hover:text-rose-600'
                            }`}
                          >
                            <Heart
                              className={`h-3.5 w-3.5 ${
                                isLiked ? 'fill-rose-500' : ''
                              }`}
                            />
                            {likesList.length}
                          </button>

                          <Link
                            href={`/posts/${postId}`}
                            className="inline-flex items-center gap-1 transition hover:text-blue-600"
                            title="View comments"
                          >
                            <MessageSquare className="h-3.5 w-3.5 text-blue-500" />
                            {post.comments?.length || 0}
                          </Link>
                        </div>

                        <Link
                          href={`/posts/${postId}`}
                          className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                        >
                          View Post <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>

              <LoadMoreButton
                hasMore={hasMore}
                loadingMore={loadingMore}
                loadedCount={posts.length}
                totalCount={total}
                onClick={() => fetchPosts(page + 1, true)}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}