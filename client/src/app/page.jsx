'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  MapPin,
  Users,
  ArrowRight,
  Building2,
  Sparkles,
  Plus,
} from 'lucide-react';
import PageHero from '../components/PageHero';
import PageToolbar from '../components/PageToolbar';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

export default function HomePage() {
  const [communities, setCommunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const fetchCommunities = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await fetch(`${API_BASE}/communities`, {
          credentials: 'include',
        });
        if (!res.ok) throw new Error('Failed to load communities');
        const data = await res.json();
        setCommunities(
          Array.isArray(data?.communities) ? data.communities : Array.isArray(data) ? data : []
        );
      } catch (err) {
        setError(err.message || 'Could not load communities.');
      } finally {
        setLoading(false);
      }
    };
    fetchCommunities();
  }, []);

  const filteredCommunities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return communities;
    return communities.filter((c) =>
      [c.name, c.description, c.cityOrVillage, c.city, c.state]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [communities, searchQuery]);

  const totalCities = useMemo(() => {
    return new Set(
      communities.map((c) => c.cityOrVillage || c.city).filter(Boolean)
    ).size;
  }, [communities]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-sky-50/70 to-indigo-100/50 pb-16">
      <PageHero
        badge="Hometown Hub"
        icon={Sparkles}
        title="Reconnect with Your Hometown"
        subtitle="Find updates, events, and discussions from your city or village."
        stats={[
          { label: 'Communities', value: communities.length },
          { label: 'Cities', value: totalCities },
        ]}
      />

      <div className="mx-auto -mt-6 max-w-6xl px-4 sm:px-6 lg:px-8">
        <PageToolbar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search by city or village..."
        />

        {error && (
          <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="overflow-hidden rounded-2xl border border-indigo-100 bg-white shadow-sm shadow-indigo-200/40"
              >
                <div className="h-40 animate-pulse bg-indigo-100/70" />
                <div className="space-y-3 p-5">
                  <div className="h-5 w-2/3 animate-pulse rounded bg-indigo-100/80" />
                  <div className="h-4 w-full animate-pulse rounded bg-indigo-100/80" />
                  <div className="h-10 w-full animate-pulse rounded-xl bg-indigo-100/80" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredCommunities.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-indigo-200 bg-white px-6 py-16 text-center">
            <Building2 className="mx-auto h-12 w-12 text-indigo-300" />
            <h3 className="mt-4 text-lg font-semibold text-slate-900">
              No communities found
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Try searching for a different city or village, or create a new hub.
            </p>
            <Link
              href="/create"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Create Post
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCommunities.map((c) => {
              const city = c.cityOrVillage || c.city || 'Local Hub';
              const memberCount = c.members?.length || c.memberCount || 0;

              return (
                <article
                  key={c._id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-indigo-100 bg-white shadow-sm shadow-indigo-200/40 transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  {/* Unified h-40 Card Header */}
                  <div className="relative h-40 w-full overflow-hidden bg-gradient-to-br from-indigo-400 via-sky-400 to-cyan-300">
                    <div className="relative flex h-full w-full flex-col items-center justify-center p-4 text-white">
                      <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/25 blur-2xl" />
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/50 bg-white/25 backdrop-blur-md">
                        <Building2 className="h-6 w-6 text-white" />
                      </div>
                      <span className="mt-2.5 text-xs font-semibold uppercase tracking-wider text-white/95 drop-shadow-sm">
                        Hometown Hub
                      </span>
                    </div>

                    <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/60 px-3 py-1 text-xs font-semibold text-indigo-950 shadow-sm backdrop-blur-md">
                      <MapPin className="h-3.5 w-3.5 text-indigo-700" />
                      <span className="max-w-[160px] truncate">{city}</span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="flex flex-1 flex-col p-5">
                    <h2 className="text-lg font-bold text-slate-900 line-clamp-1">
                      {c.name}
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">
                      {c.description ||
                        'Find updates, events, and discussions from your city or village.'}
                    </p>

                    <div className="mt-auto flex items-center justify-between border-t border-indigo-100/70 pt-4 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                        <Users className="h-4 w-4 text-indigo-600" />
                        {memberCount} {memberCount === 1 ? 'member' : 'members'}
                      </span>
                      <Link
                        href={`/communities/${c._id}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-indigo-100 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                      >
                        Open Feed
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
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