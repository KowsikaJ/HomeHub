'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  MapPin,
  Plus,
  Building2,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import PageHero from '../../../components/PageHero';
import PageToolbar from '../../../components/PageToolbar';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

export default function CommunitiesPage() {
  const [communities, setCommunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all');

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
        setError(err.message || 'Could not fetch communities.');
      } finally {
        setLoading(false);
      }
    };
    fetchCommunities();
  }, []);

  const filteredCommunities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return communities.filter((c) => {
      if (activeTab === 'popular' && (c.members?.length || c.memberCount || 0) < 5) {
        return false;
      }
      if (!q) return true;
      return [c.name, c.description, c.cityOrVillage, c.city, c.state]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [communities, searchQuery, activeTab]);

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <PageHero
        badge="Neighborhood Hubs"
        icon={Sparkles}
        title="Communities"
        subtitle="Join local communities, stay informed about updates, and connect with neighbors."
        stats={[
          { label: 'Communities', value: communities.length },
          {
            label: 'Cities',
            value: new Set(
              communities.map((c) => c.cityOrVillage || c.city).filter(Boolean)
            ).size,
          },
        ]}
      />

      <div className="mx-auto mt-6 max-w-6xl px-4 sm:px-6 lg:px-8">
        <PageToolbar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search by community name, city, or state..."
          activeTab={activeTab}
          onTabChange={setActiveTab}
          tabs={[
            { id: 'all', label: 'All Communities' },
            { id: 'popular', label: 'Popular' },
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
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="h-40 animate-pulse bg-blue-50" />
                <div className="space-y-3 p-5">
                  <div className="h-5 w-2/3 animate-pulse rounded bg-slate-100" />
                  <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                  <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredCommunities.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 bg-white px-6 py-16 text-center">
            <Building2 className="mx-auto h-10 w-10 text-blue-300" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">No communities found</h3>
            <p className="mt-1 text-sm text-slate-500">
              Try a different search or create a new community for your area.
            </p>
            <Link
              href="/communities/create"
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Create Post
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCommunities.map((c) => {
              const location = [c.cityOrVillage || c.city, c.state].filter(Boolean).join(', ');
              const memberCount = c.members?.length || c.memberCount || 0;
              return (
                <article
                  key={c._id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-blue-200 hover:shadow-md"
                >
                  <div className="relative h-40 w-full overflow-hidden border-b border-blue-100 bg-gradient-to-br from-blue-50 to-sky-50">
                    <div className="flex h-full w-full flex-col items-center justify-center p-4">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-100 bg-white shadow-sm">
                        <Building2 className="h-5 w-5 text-blue-600" />
                      </div>
                      <span className="mt-2 text-[11px] font-medium uppercase tracking-wider text-blue-700/80">
                        Community Hub
                      </span>
                    </div>

                    <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/95 px-2.5 py-1 text-xs font-medium text-slate-700 shadow-sm backdrop-blur-sm">
                      <MapPin className="h-3.5 w-3.5 text-blue-600" />
                      <span className="max-w-[160px] truncate">{location || 'Local Hub'}</span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <h2 className="text-base font-semibold text-slate-900 line-clamp-1">
                      {c.name}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500 line-clamp-2">
                      {c.description ||
                        'Connect with neighbors and stay updated on local happenings.'}
                    </p>

                    <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                        <Users className="h-3.5 w-3.5 text-blue-500" />
                        {memberCount} {memberCount === 1 ? 'member' : 'members'}
                      </span>
                      <Link
                        href={`/communities/${c._id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                      >
                        Visit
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