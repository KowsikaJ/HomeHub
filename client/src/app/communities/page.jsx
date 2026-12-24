'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  MapPin,
  Users,
  Plus,
  CheckCircle2,
  ArrowRight,
  Tag,
} from 'lucide-react';
import PageHero from '../../components/PageHero';
import PageToolbar from '../../components/PageToolbar';
import CreateCommunityModal from '../../components/community/CreateCommunityModal';
import { useToast } from '../../components/ToastProvider';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

export default function CommunitiesPage() {
  const toast = useToast();

  const [communities, setCommunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'joined'
  const [joiningId, setJoiningId] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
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

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const fetchCommunities = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetch(`${API_BASE}/communities`, {
        method: 'GET',
        credentials: 'include',
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error('Failed to load communities');
      const data = await res.json();
      const list = Array.isArray(data?.communities)
        ? data.communities
        : Array.isArray(data)
        ? data
        : [];
      setCommunities(list);
    } catch (err) {
      setError(err.message || 'Something went wrong while fetching communities.');
      toast.error(err.message || 'Could not load communities.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCommunities();
  }, []);

  const isMemberOf = (community) => {
    if (!currentUserId) return false;
    const members = community?.members || [];
    return members.some((m) => String(m?._id || m) === currentUserId);
  };

  const handleToggleJoin = async (community) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!token && !currentUserId) {
      toast.info('Please sign in to join a community.');
      return;
    }

    const wasMember = isMemberOf(community);
    setJoiningId(community._id);

    try {
      const res = await fetch(`${API_BASE}/communities/${community._id}/join`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getHeaders(),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Could not update membership');
      }

      const updatedCommunity = data?.community;
      setCommunities((prev) =>
        prev.map((c) => {
          if (c._id !== community._id) return c;
          if (updatedCommunity) return updatedCommunity;

          const currentMembers = (c.members || []).map((m) => String(m?._id || m));
          const nextMembers = wasMember
            ? currentMembers.filter((id) => id !== currentUserId)
            : [...currentMembers, currentUserId];

          return {
            ...c,
            members: nextMembers,
            memberCount: nextMembers.length,
          };
        })
      );

      toast.success(
        wasMember
          ? `Left "${community.name}".`
          : `Joined "${community.name}"!`
      );
    } catch (err) {
      toast.error(err.message || 'Failed to update community membership.');
    } finally {
      setJoiningId(null);
    }
  };

  const stats = useMemo(() => {
    const joinedCount = communities.filter((c) => isMemberOf(c)).length;
    const totalMembers = communities.reduce(
      (sum, c) => sum + (c.memberCount ?? c.members?.length ?? 0),
      0
    );
    return { total: communities.length, joinedCount, totalMembers };
  }, [communities, currentUserId]);

  const filteredCommunities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return communities.filter((c) => {
      if (activeFilter === 'joined' && !isMemberOf(c)) return false;

      if (!q) return true;
      const haystack = [c.name, c.cityOrVillage, c.city, c.category, c.description]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [communities, searchQuery, activeFilter, currentUserId]);

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <PageHero
        badge="Local Hubs"
        icon={Building2}
        title="Communities"
        subtitle="Discover neighborhood groups, alumni networks, cultural circles, and local hubs—or start your own."
        stats={[
          { label: 'Communities', value: stats.total },
          { label: 'Joined', value: stats.joinedCount },
          { label: 'Members', value: stats.totalMembers },
        ]}
      />

      <div className="mx-auto mt-6 max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Toolbar + New Community Button */}
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1">
            <PageToolbar
              searchValue={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Search by community name, city, or category..."
              activeTab={activeFilter}
              onTabChange={setActiveFilter}
              tabs={[
                { id: 'all', label: 'All Communities' },
                { id: 'joined', label: 'Joined' },
              ]}
            />
          </div>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            New Community
          </button>
        </div>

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
                className="overflow-hidden rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="h-11 w-11 animate-pulse rounded-xl bg-blue-50" />
                <div className="mt-4 h-5 w-2/3 animate-pulse rounded bg-slate-100" />
                <div className="mt-2 h-4 w-full animate-pulse rounded bg-slate-100" />
                <div className="mt-5 h-9 w-full animate-pulse rounded-lg bg-slate-100" />
              </div>
            ))}
          </div>
        ) : filteredCommunities.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 bg-white px-6 py-16 text-center">
            <Building2 className="mx-auto h-10 w-10 text-blue-300" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              No communities found
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {searchQuery || activeFilter !== 'all'
                ? 'Try clearing your search or switching the filter tab.'
                : 'Be the first to start a community for your neighborhood!'}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              {(searchQuery || activeFilter !== 'all') && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setActiveFilter('all');
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Reset Filters
                </button>
              )}
              <button
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                Create Community
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCommunities.map((community) => {
              const joined = isMemberOf(community);
              const memberCount =
                community.memberCount ?? community.members?.length ?? 0;
              const city = community.cityOrVillage || community.city || '';

              return (
                <article
                  key={community._id}
                  className="group flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white p-5 transition hover:border-blue-200 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600">
                        <Building2 className="h-5 w-5" />
                      </div>

                      {joined ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Joined
                        </span>
                      ) : community.category ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                          <Tag className="h-3 w-3" />
                          {community.category}
                        </span>
                      ) : null}
                    </div>

                    <h2 className="mt-4 text-base font-semibold text-slate-900 line-clamp-1">
                      {community.name}
                    </h2>

                    {city && (
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                        <MapPin className="h-3.5 w-3.5 text-blue-500" />
                        <span>{city}</span>
                      </div>
                    )}

                    <p className="mt-2.5 text-sm text-slate-500 line-clamp-2">
                      {community.description ||
                        'Connect with neighbors, share updates, and discover local events.'}
                    </p>
                  </div>

                  <div className="mt-5">
                    <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-blue-500" />
                        {memberCount} {memberCount === 1 ? 'member' : 'members'}
                      </span>
                      <Link
                        href={`/communities/${community._id}`}
                        className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                      >
                        Open Hub <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>

                    <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        disabled={joiningId === community._id}
                        onClick={() => handleToggleJoin(community)}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                          joined
                            ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-red-50 hover:border-red-200 hover:text-red-700'
                            : 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700'
                        } disabled:opacity-60`}
                      >
                        {joiningId === community._id
                          ? 'Updating...'
                          : joined
                          ? 'Leave'
                          : 'Join'}
                      </button>

                      <Link
                        href={`/communities/${community._id}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                      >
                        View Feed
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Create New Community Modal */}
      <CreateCommunityModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={(newCommunity) => {
          if (newCommunity?._id) {
            setCommunities((prev) => [newCommunity, ...prev]);
          } else {
            fetchCommunities();
          }
        }}
      />
    </div>
  );
}