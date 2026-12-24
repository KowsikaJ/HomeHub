'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Building2,
  FileText,
  Users,
  CheckCircle2,
  XCircle,
  Trash2,
  Search,
  MapPin,
  Calendar,
  Store,
  MessageSquare,
  Clock,
  Lock,
  ArrowRight,
  UserCog,
} from 'lucide-react';
import PageHero from '../../components/PageHero';
import { useToast } from '../../components/ToastProvider';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

export default function AdminDashboardPage() {
  const toast = useToast();

  const [user, setUser] = useState(null);
  const [communities, setCommunities] = useState([]);
  const [posts, setPosts] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('communities'); // 'communities' | 'posts' | 'users'
  const [communityFilter, setCommunityFilter] = useState('all'); // 'all' | 'pending' | 'approved' | 'rejected'
  const [searchQuery, setSearchQuery] = useState('');
  const [actionId, setActionId] = useState(null);

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadAdminData = async () => {
    try {
      setLoading(true);
      const storedUser = localStorage.getItem('user');
      if (storedUser) {
        setUser(JSON.parse(storedUser));
      }

      const headers = getHeaders();
      const [commRes, postsRes, usersRes] = await Promise.allSettled([
        fetch(`${API_BASE}/communities`, { credentials: 'include', headers }),
        fetch(`${API_BASE}/posts`, { credentials: 'include', headers }),
        fetch(`${API_BASE}/users`, { credentials: 'include', headers }),
      ]);

      if (commRes.status === 'fulfilled' && commRes.value.ok) {
        const data = await commRes.value.json();
        setCommunities(
          Array.isArray(data?.communities)
            ? data.communities
            : Array.isArray(data)
            ? data
            : []
        );
      }

      if (postsRes.status === 'fulfilled' && postsRes.value.ok) {
        const data = await postsRes.value.json();
        setPosts(
          Array.isArray(data?.posts)
            ? data.posts
            : Array.isArray(data)
            ? data
            : []
        );
      }

      if (usersRes.status === 'fulfilled' && usersRes.value.ok) {
        const data = await usersRes.value.json();
        setUsersList(
          Array.isArray(data?.users)
            ? data.users
            : Array.isArray(data)
            ? data
            : []
        );
      }
    } catch {
      toast.error('Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const isAdmin =
    Boolean(user) &&
    (user?.role === 'admin' ||
      user?.role === 'superadmin' ||
      user?.isAdmin === true);

  const handleUpdateCommunityStatus = async (communityId, status, name) => {
    setActionId(`${communityId}-${status}`);
    try {
      const res = await fetch(`${API_BASE}/communities/${communityId}/status`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || `Could not mark community as ${status}`);
      }

      setCommunities((prev) =>
        prev.map((c) =>
          c._id === communityId
            ? { ...c, ...(data?.community || {}), status, isApproved: status === 'approved' }
            : c
        )
      );
      toast.success(
        status === 'approved' ? `Approved "${name}"!` : `Rejected "${name}".`
      );
    } catch (err) {
      toast.error(err.message || 'Status update failed.');
    } finally {
      setActionId(null);
    }
  };

  const handleDeleteCommunity = async (communityId, name) => {
    if (!window.confirm(`Permanently delete "${name}"?`)) return;

    setActionId(`${communityId}-delete`);
    try {
      const res = await fetch(`${API_BASE}/communities/${communityId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: getHeaders(),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.message || 'Could not delete community');
      }

      setCommunities((prev) => prev.filter((c) => c._id !== communityId));
      toast.success(`Deleted "${name}".`);
    } catch (err) {
      toast.error(err.message || 'Delete failed.');
    } finally {
      setActionId(null);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm('Delete this post permanently?')) return;

    setActionId(`${postId}-delete`);
    try {
      const res = await fetch(`${API_BASE}/posts/${postId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: getHeaders(),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.message || 'Could not delete post');
      }

      setPosts((prev) => prev.filter((p) => p._id !== postId));
      toast.success('Post removed by moderator.');
    } catch (err) {
      toast.error(err.message || 'Could not delete post.');
    } finally {
      setActionId(null);
    }
  };

  const handleToggleUserRole = async (targetUser) => {
    const currentRole = targetUser.role === 'admin' ? 'admin' : 'user';
    const nextRole = currentRole === 'admin' ? 'user' : 'admin';

    setActionId(`${targetUser._id}-role`);
    try {
      const res = await fetch(`${API_BASE}/users/${targetUser._id}/role`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getHeaders(),
        body: JSON.stringify({ role: nextRole }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Could not update user role');
      }

      setUsersList((prev) =>
        prev.map((u) => (u._id === targetUser._id ? { ...u, role: nextRole } : u))
      );
      toast.success(`${targetUser.name} is now ${nextRole}.`);
    } catch (err) {
      toast.error(err.message || 'Role update failed.');
    } finally {
      setActionId(null);
    }
  };

  const handleDeleteUser = async (targetUser) => {
    if (!window.confirm(`Remove user "${targetUser.name}"?`)) return;

    setActionId(`${targetUser._id}-delete`);
    try {
      const res = await fetch(`${API_BASE}/users/${targetUser._id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: getHeaders(),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.message || 'Could not delete user');
      }

      setUsersList((prev) => prev.filter((u) => u._id !== targetUser._id));
      toast.success(`Removed "${targetUser.name}".`);
    } catch (err) {
      toast.error(err.message || 'Could not remove user.');
    } finally {
      setActionId(null);
    }
  };

  const getCommunityStatus = (c) => {
    if (c.status) return c.status.toLowerCase();
    if (c.isApproved === false) return 'pending';
    return 'approved';
  };

  const stats = useMemo(() => {
    const pending = communities.filter((c) => getCommunityStatus(c) === 'pending').length;
    return {
      totalCommunities: communities.length,
      pending,
      totalPosts: posts.length,
      totalUsers: usersList.length,
    };
  }, [communities, posts, usersList]);

  const filteredCommunities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return communities.filter((c) => {
      const st = getCommunityStatus(c);
      if (communityFilter !== 'all' && st !== communityFilter) return false;
      if (!q) return true;
      return [c.name, c.cityOrVillage, c.city, c.category]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [communities, communityFilter, searchQuery]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((p) => {
      if (!q) return true;
      return [p.title, p.content, p.author?.name, p.community?.name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [posts, searchQuery]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return usersList.filter((u) => {
      if (!q) return true;
      return [u.name, u.email, u.role, u.cityOrVillage, u.city]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [usersList, searchQuery]);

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

  const getPostBadge = (type) => {
    const t = (type || '').toLowerCase();
    if (t === 'event')
      return { label: 'Event', icon: Calendar, cls: 'border-sky-200 bg-sky-50 text-sky-700' };
    if (t === 'business')
      return {
        label: 'Business',
        icon: Store,
        cls: 'border-indigo-200 bg-indigo-50 text-indigo-700',
      };
    return {
      label: 'Discussion',
      icon: MessageSquare,
      cls: 'border-blue-200 bg-blue-50 text-blue-700',
    };
  };

  // Block non-admins cleanly
  if (!loading && !isAdmin) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-20">
        <div className="mx-auto max-w-md rounded-2xl border border-red-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900">Admin Access Required</h2>
          <p className="mt-1.5 text-sm text-slate-500">
            {user
              ? 'Your account does not have admin privileges to access this dashboard.'
              : 'Please sign in with an admin account to manage Hometown Hub.'}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Link
              href="/"
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Go Home
            </Link>
            {!user && (
              <Link
                href="/login"
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <PageHero
        badge="Admin Control"
        icon={ShieldCheck}
        title="Admin Dashboard"
        subtitle="Approve communities, moderate posts, and manage member roles across Hometown Hub."
        stats={[
          { label: 'Communities', value: stats.totalCommunities },
          { label: 'Pending', value: stats.pending },
          { label: 'Posts', value: stats.totalPosts },
          { label: 'Users', value: stats.totalUsers },
        ]}
      />

      <div className="mx-auto mt-6 max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Top Tabs & Search */}
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'communities', label: `Communities (${communities.length})`, icon: Building2 },
              { id: 'posts', label: `Posts (${posts.length})`, icon: FileText },
              { id: 'users', label: `Users (${usersList.length})`, icon: Users },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => {
                  setActiveTab(id);
                  setSearchQuery('');
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  activeTab === id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${activeTab}...`}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        {/* Sub-filter for Communities */}
        {activeTab === 'communities' && (
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: 'All' },
              { id: 'pending', label: `Pending (${stats.pending})` },
              { id: 'approved', label: 'Approved' },
              { id: 'rejected', label: 'Rejected' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setCommunityFilter(f.id)}
                className={`rounded-full border px-3.5 py-1 text-xs font-semibold transition ${
                  communityFilter === f.id
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}

        {/* Content */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : activeTab === 'communities' ? (
          filteredCommunities.length === 0 ? (
            <div className="rounded-xl border border-dashed border-blue-200 bg-white px-6 py-14 text-center">
              <Building2 className="mx-auto h-10 w-10 text-blue-300" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                No communities match this filter
              </h3>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredCommunities.map((c) => {
                const status = getCommunityStatus(c);
                const city = c.cityOrVillage || c.city || 'Unknown city';
                const memberCount = c.memberCount ?? c.members?.length ?? 0;

                return (
                  <div
                    key={c._id}
                    className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-200 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                        <Building2 className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">{c.name}</h3>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                              status === 'approved'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : status === 'rejected'
                                ? 'border-red-200 bg-red-50 text-red-700'
                                : 'border-amber-200 bg-amber-50 text-amber-700'
                            }`}
                          >
                            {status}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-blue-500" />
                            {city}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5 text-blue-500" />
                            {memberCount} members
                          </span>
                          <Link
                            href={`/communities/${c._id}`}
                            className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                          >
                            View <ArrowRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {status !== 'approved' && (
                        <button
                          disabled={actionId === `${c._id}-approved`}
                          onClick={() =>
                            handleUpdateCommunityStatus(c._id, 'approved', c.name)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve
                        </button>
                      )}
                      {status !== 'rejected' && (
                        <button
                          disabled={actionId === `${c._id}-rejected`}
                          onClick={() =>
                            handleUpdateCommunityStatus(c._id, 'rejected', c.name)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-100 disabled:opacity-60"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      )}
                      <button
                        disabled={actionId === `${c._id}-delete`}
                        onClick={() => handleDeleteCommunity(c._id, c.name)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : activeTab === 'posts' ? (
          filteredPosts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-blue-200 bg-white px-6 py-14 text-center">
              <FileText className="mx-auto h-10 w-10 text-blue-300" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                No posts found
              </h3>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPosts.map((p) => {
                const badge = getPostBadge(p.type || p.postType);
                const BadgeIcon = badge.icon;

                return (
                  <div
                    key={p._id}
                    className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-200 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                        >
                          <BadgeIcon className="h-3 w-3" />
                          {badge.label}
                        </span>
                        <span className="text-xs font-semibold text-slate-700">
                          {p.author?.name || 'Neighbor'}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                          <Clock className="h-3 w-3" />
                          {formatDate(p.createdAt)}
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-bold text-slate-900">
                        {p.title || 'Community Post'}
                      </h3>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                        {p.content}
                      </p>
                    </div>

                    <button
                      disabled={actionId === `${p._id}-delete`}
                      onClick={() => handleDeletePost(p._id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>
          )
        ) : filteredUsers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 bg-white px-6 py-14 text-center">
            <Users className="mx-auto h-10 w-10 text-blue-300" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              No users loaded
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Make sure your backend exposes <code>GET /api/v1/users</code> for admins.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredUsers.map((u) => {
              const role = u.role === 'admin' ? 'admin' : 'user';
              const isSelf = String(u._id) === String(user?._id || user?.id);

              return (
                <div
                  key={u._id}
                  className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-200 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{u.name}</h3>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                          role === 'admin'
                            ? 'border-blue-200 bg-blue-50 text-blue-700'
                            : 'border-slate-200 bg-slate-50 text-slate-600'
                        }`}
                      >
                        {role}
                      </span>
                      {isSelf && (
                        <span className="text-[11px] font-medium text-slate-400">(You)</span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{u.email}</p>
                  </div>

                  {!isSelf && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        disabled={actionId === `${u._id}-role`}
                        onClick={() => handleToggleUserRole(u)}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-60"
                      >
                        <UserCog className="h-3.5 w-3.5" />
                        {role === 'admin' ? 'Demote to User' : 'Make Admin'}
                      </button>
                      <button
                        disabled={actionId === `${u._id}-delete`}
                        onClick={() => handleDeleteUser(u)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}