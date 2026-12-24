'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Store,
  Bookmark,
  MapPin,
  Clock,
  Phone,
  ArrowRight,
  Plus,
  X,
  Building2,
} from 'lucide-react';
import PageHero from '../../components/PageHero';
import LoadMoreButton from '../../components/LoadMoreButton';
import { useToast } from '../../components/ToastProvider';
import { getImageUrl } from '../../utils/getImageUrl';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';
const PAGE_LIMIT = 9;

export default function BusinessesPage() {
  const toast = useToast();

  const [businesses, setBusinesses] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [bookmarkedIds, setBookmarkedIds] = useState([]);

  // Load saved bookmarks from localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem('user');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.bookmarks)) {
          setBookmarkedIds(parsed.bookmarks.map((b) => String(b?._id || b)));
        }
      }
    } catch {
      // ignore
    }
  }, []);

  // Debounce search input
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

  const fetchBusinesses = useCallback(
    async (targetPage = 1, append = false) => {
      try {
        if (append) setLoadingMore(true);
        else setLoading(true);

        const params = new URLSearchParams({
          page: String(targetPage),
          limit: String(PAGE_LIMIT),
        });
        if (debouncedSearch) params.set('search', debouncedSearch);

        const res = await fetch(
          `${API_BASE}/posts/businesses?${params.toString()}`,
          {
            credentials: 'include',
            headers: getHeaders(),
          }
        );

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.message || 'Failed to fetch businesses');
        }

        const list = Array.isArray(data?.businesses)
          ? data.businesses
          : Array.isArray(data?.posts)
          ? data.posts
          : Array.isArray(data)
          ? data
          : [];

        setBusinesses((prev) => {
          if (!append) return list;
          const seen = new Set(prev.map((b) => String(b._id || b.id)));
          const uniqueNew = list.filter(
            (b) => !seen.has(String(b._id || b.id))
          );
          return [...prev, ...uniqueNew];
        });

        setPage(data.page || targetPage);
        setHasMore(Boolean(data.hasMore));
        setTotal(typeof data.total === 'number' ? data.total : list.length);
      } catch (err) {
        toast.error(err.message || 'Could not load local businesses.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [debouncedSearch]
  );

  useEffect(() => {
    fetchBusinesses(1, false);
  }, [fetchBusinesses]);

  const handleToggleBookmark = async (postId) => {
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!token) {
      toast.error('Please sign in to save businesses.');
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
        data.bookmarked ? 'Business saved to bookmarks' : 'Removed from saved'
      );
    } catch (err) {
      toast.error(err.message || 'Could not update bookmark.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <PageHero
        badge="Support Local"
        icon={Store}
        title="Local Businesses"
        subtitle="Discover trusted shops, services, restaurants, and makers right in your neighborhood."
      />

      <div className="relative z-10 mx-auto mt-6 max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Search Bar */}
        <div className="flex flex-col gap-3 rounded-2xl border border-indigo-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:p-5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search businesses by name, service, or address..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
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

          <Link
            href="/create"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            List a Business
          </Link>
        </div>

        {/* Businesses Grid */}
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
          ) : businesses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-indigo-200 bg-white px-6 py-16 text-center">
              <Store className="mx-auto h-10 w-10 text-indigo-300" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                No businesses found
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {searchInput
                  ? 'Try adjusting your search keywords.'
                  : 'Be the first to list a local shop or service for your community.'}
              </p>
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Clear Search
                </button>
              ) : (
                <Link
                  href="/create"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus className="h-4 w-4" />
                  Add Business
                </Link>
              )}
            </div>
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {businesses.map((biz) => {
                  const bizId = String(biz._id || biz.id);
                  const imageUrl = getImageUrl(biz.image || biz.imageUrl);
                  const isSaved = bookmarkedIds.includes(bizId);

                  return (
                    <article
                      key={bizId}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
                    >
                      <div>
                        {/* Top Bar */}
                        <div className="flex items-start justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                            <Store className="h-3 w-3" />
                            Local Business
                          </span>

                          <button
                            type="button"
                            onClick={() => handleToggleBookmark(bizId)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                              isSaved
                                ? 'border-amber-400 bg-amber-50 text-amber-700'
                                : 'border-slate-200 bg-white text-slate-500 hover:border-amber-300 hover:text-amber-600'
                            }`}
                            aria-label={isSaved ? 'Remove bookmark' : 'Save business'}
                          >
                            <Bookmark
                              className={`h-3.5 w-3.5 ${
                                isSaved ? 'fill-amber-500' : ''
                              }`}
                            />
                          </button>
                        </div>

                        {/* Cover Image */}
                        {imageUrl && (
                          <Link href={`/posts/${bizId}`} className="block">
                            <img
                              src={imageUrl}
                              alt={biz.businessName || biz.title || 'Business'}
                              className="mt-3 h-40 w-full rounded-xl border border-slate-100 object-cover transition hover:opacity-95"
                            />
                          </Link>
                        )}

                        {/* Name & Description */}
                        <Link href={`/posts/${bizId}`} className="block">
                          <h3 className="mt-3 text-base font-bold text-slate-900 hover:text-indigo-700">
                            {biz.businessName || biz.title || 'Local Business'}
                          </h3>
                        </Link>
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                          {biz.content || biz.description}
                        </p>

                        {/* Contact & Address Details */}
                        <div className="mt-3 space-y-1.5 text-[11px] text-slate-500">
                          {(biz.businessAddress || biz.location) && (
                            <div className="flex items-start gap-1.5">
                              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                              <span className="line-clamp-1">
                                {biz.businessAddress || biz.location}
                              </span>
                            </div>
                          )}
                          {biz.businessPhone && (
                            <div className="flex items-center gap-1.5">
                              <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              <span>{biz.businessPhone}</span>
                            </div>
                          )}
                          {biz.businessHours && (
                            <div className="flex items-center gap-1.5">
                              <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                              <span className="truncate">{biz.businessHours}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Footer Link */}
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                        <span className="inline-flex min-w-0 items-center gap-1 truncate font-medium text-slate-600">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                          <span className="truncate">
                            {biz.community?.name || 'Hometown Hub'}
                          </span>
                        </span>
                        <Link
                          href={`/posts/${bizId}`}
                          className="inline-flex shrink-0 items-center gap-1 font-semibold text-indigo-600 hover:underline"
                        >
                          Details <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>

              <LoadMoreButton
                hasMore={hasMore}
                loadingMore={loadingMore}
                loadedCount={businesses.length}
                totalCount={total}
                onClick={() => fetchBusinesses(page + 1, true)}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}