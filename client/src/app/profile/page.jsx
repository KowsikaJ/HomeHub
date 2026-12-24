'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  User,
  MapPin,
  Edit3,
  Camera,
  Loader2,
  FileText,
  Building2,
  Trash2,
  X,
  Calendar,
  CalendarPlus,
  Store,
  MessageSquare,
  Heart,
  Clock,
  ArrowRight,
  Users,
  Save,
  Bookmark,
  Check,
  Star,
} from 'lucide-react';
import { useToast } from '../../components/ToastProvider';
import { downloadEventIcs } from '../../utils/exportIcs';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';
const SERVER_BASE = API_BASE.replace(/\/api\/v1\/?$/, '');

const getImageUrl = (raw) => {
  if (!raw) return null;
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  return `${SERVER_BASE}${raw.startsWith('/') ? '' : '/'}${raw}`;
};

export default function ProfilePage() {
  const toast = useToast();
  const avatarInputRef = useRef(null);

  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const [communities, setCommunities] = useState([]);
  const [savedPosts, setSavedPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('posts'); // 'posts' | 'communities' | 'rsvps' | 'saved'

  // Edit Profile modal state
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    city: '',
    bio: '',
    avatar: '',
  });

  // Edit Post modal state
  const [editingPost, setEditingPost] = useState(null);
  const [savingPost, setSavingPost] = useState(false);
  const [postForm, setPostForm] = useState({ title: '', content: '' });

  const getHeaders = () => {
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadProfileData = async () => {
    try {
      setLoading(true);
      const headers = getHeaders();

      const [meRes, postsRes, commRes, bookmarksRes] = await Promise.allSettled([
        fetch(`${API_BASE}/users/me`, { credentials: 'include', headers }),
        fetch(`${API_BASE}/posts`, { credentials: 'include', headers }),
        fetch(`${API_BASE}/communities`, { credentials: 'include', headers }),
        fetch(`${API_BASE}/users/me/bookmarks`, { credentials: 'include', headers }),
      ]);

      let currentUser = null;
      if (meRes.status === 'fulfilled' && meRes.value.ok) {
        const data = await meRes.value.json();
        currentUser = data?.user || data;
      } else {
        const raw =
          typeof window !== 'undefined' ? localStorage.getItem('user') : null;
        if (raw) {
          try {
            currentUser = JSON.parse(raw);
          } catch {
            currentUser = null;
          }
        }
      }

      setUser(currentUser);
      if (currentUser) {
        setEditForm({
          name: currentUser.name || '',
          city:
            currentUser.city ||
            currentUser.hometown?.cityOrVillage ||
            currentUser.cityOrVillage ||
            '',
          bio: currentUser.bio || '',
          avatar: currentUser.avatar || '',
        });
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

      if (bookmarksRes.status === 'fulfilled' && bookmarksRes.value.ok) {
        const data = await bookmarksRes.value.json();
        setSavedPosts(
          Array.isArray(data?.bookmarks)
            ? data.bookmarks
            : Array.isArray(data?.posts)
            ? data.posts
            : Array.isArray(data)
            ? data
            : []
        );
      }
    } catch {
      toast.error('Failed to load profile data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfileData();
  }, []);

  const currentUserId = String(user?._id || user?.id || '');

  const myPosts = useMemo(() => {
    if (!currentUserId) return [];
    return posts.filter((p) => {
      const authorId = String(p.author?._id || p.author?.id || p.author || '');
      return authorId === currentUserId;
    });
  }, [posts, currentUserId]);

  const joinedCommunities = useMemo(() => {
    if (!currentUserId) return [];
    return communities.filter((c) => {
      const members = Array.isArray(c.members) ? c.members : [];
      return members.some((m) => String(m?._id || m?.id || m) === currentUserId);
    });
  }, [communities, currentUserId]);

  const myRsvps = useMemo(() => {
    if (!currentUserId) return [];
    return posts.filter((p) => {
      const going = p.rsvps?.going || [];
      const interested = p.rsvps?.interested || [];
      return (
        going.some((id) => String(id?._id || id) === currentUserId) ||
        interested.some((id) => String(id?._id || id) === currentUserId)
      );
    });
  }, [posts, currentUserId]);

  // Avatar upload handler
  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be smaller than 5 MB.');
      return;
    }

    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('image', file);

      const token =
        typeof window !== 'undefined' ? localStorage.getItem('token') : null;

      const res = await fetch(`${API_BASE}/upload`, {
        method: 'POST',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      const uploadedUrl =
        data?.url || data?.imageUrl || data?.fileUrl || data?.path;

      if (!res.ok || !uploadedUrl) {
        throw new Error(data?.message || 'Avatar upload failed');
      }

      setEditForm((prev) => ({ ...prev, avatar: uploadedUrl }));
      toast.success('Profile photo uploaded! Click Save Changes to apply.');
    } catch (err) {
      toast.error(err.message || 'Could not upload avatar.');
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  // Save Profile handler
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!editForm.name.trim()) {
      toast.error('Name cannot be empty.');
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch(`${API_BASE}/users/me`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getHeaders(),
        body: JSON.stringify({
          name: editForm.name.trim(),
          city: editForm.city.trim(),
          bio: editForm.bio.trim(),
          avatar: editForm.avatar,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Failed to update profile');
      }

      const updatedUser = data?.user || { ...user, ...editForm };
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      window.dispatchEvent(new Event('storage'));
      setShowEditProfile(false);
      toast.success('Profile updated successfully!');
    } catch (err) {
      toast.error(err.message || 'Could not save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  // Open Edit Post modal
  const openEditPost = (post) => {
    setEditingPost(post);
    setPostForm({
      title: post.title || '',
      content: post.content || '',
    });
  };

  // Save Post edits
  const handleSavePost = async (e) => {
    e.preventDefault();
    if (!editingPost) return;

    setSavingPost(true);
    try {
      const res = await fetch(`${API_BASE}/posts/${editingPost._id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getHeaders(),
        body: JSON.stringify({
          title: postForm.title.trim(),
          content: postForm.content.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Failed to update post');
      }

      const updated = data?.post || { ...editingPost, ...postForm };
      setPosts((prev) =>
        prev.map((p) => (p._id === editingPost._id ? { ...p, ...updated } : p))
      );
      setEditingPost(null);
      toast.success('Post updated!');
    } catch (err) {
      toast.error(err.message || 'Could not update post.');
    } finally {
      setSavingPost(false);
    }
  };

  // Delete Post
  const handleDeletePost = async (postId) => {
    if (!window.confirm('Delete this post permanently?')) return;

    try {
      const res = await fetch(`${API_BASE}/posts/${postId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: getHeaders(),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.message || 'Failed to delete post');
      }

      setPosts((prev) => prev.filter((p) => p._id !== postId));
      setSavedPosts((prev) => prev.filter((p) => p._id !== postId));
      toast.success('Post deleted.');
    } catch (err) {
      toast.error(err.message || 'Could not delete post.');
    }
  };

  // RSVP toggle handler
  const handleRsvp = async (eventId, status) => {
    try {
      const res = await fetch(`${API_BASE}/posts/${eventId}/rsvp`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getHeaders(),
        body: JSON.stringify({ status }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || 'RSVP update failed');

      setPosts((prev) =>
        prev.map((p) =>
          String(p._id || p.id) === String(eventId)
            ? { ...p, rsvps: data.rsvps }
            : p
        )
      );
      setSavedPosts((prev) =>
        prev.map((p) =>
          String(p._id || p.id) === String(eventId)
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

  // Bookmark toggle handler
  const handleToggleBookmark = async (postId) => {
    try {
      const res = await fetch(`${API_BASE}/users/me/bookmarks/${postId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getHeaders(),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || 'Bookmark update failed');

      if (!data.bookmarked) {
        setSavedPosts((prev) =>
          prev.filter((p) => String(p._id || p.id) !== String(postId))
        );
      }

      const nextIds = Array.isArray(data.bookmarks)
        ? data.bookmarks.map((b) => String(b._id || b))
        : [];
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
    if (t.includes('event'))
      return {
        label: 'Event',
        icon: Calendar,
        cls: 'border-sky-200 bg-sky-50 text-sky-700',
      };
    if (t.includes('business'))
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

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-12">
        <div className="mx-auto max-w-4xl space-y-4">
          <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-20">
        <div className="mx-auto max-w-md rounded-2xl border border-blue-100 bg-white p-8 text-center shadow-sm">
          <User className="mx-auto h-10 w-10 text-blue-500" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            Sign in to view your profile
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Manage your bio, avatar, posts, RSVPs, and saved bookmarks.
          </p>
          <Link
            href="/login"
            className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const displayCity =
    user.city || user.hometown?.cityOrVillage || user.cityOrVillage || 'Hometown';
  const avatarUrl = getImageUrl(user.avatar);
  const editAvatarUrl = getImageUrl(editForm.avatar);

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-sky-600 pb-20 pt-10 text-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <h1 className="text-2xl font-bold tracking-tight">My Profile</h1>
          <p className="mt-1 text-sm text-blue-100">
            Manage your personal details, posts, RSVPs, saved bookmarks, and communities.
          </p>
        </div>
      </div>

      <div className="mx-auto -mt-14 max-w-5xl px-4 sm:px-6 lg:px-8">
        {/* Profile Summary Card */}
        <div className="rounded-2xl border border-blue-100 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-4 border-blue-50 bg-blue-100 shadow-sm">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={user.name || 'User avatar'}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-blue-700">
                    {user.name?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-slate-900">
                    {user.name}
                  </h2>
                  {user.role === 'admin' && (
                    <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-blue-700">
                      Admin
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">{user.email}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-blue-600" />
                    {displayCity}
                  </span>
                </div>
                {user.bio && (
                  <p className="mt-2 max-w-xl text-sm text-slate-600">
                    {user.bio}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditForm({
                  name: user.name || '',
                  city:
                    user.city ||
                    user.hometown?.cityOrVillage ||
                    user.cityOrVillage ||
                    '',
                  bio: user.bio || '',
                  avatar: user.avatar || '',
                });
                setShowEditProfile(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
            >
              <Edit3 className="h-4 w-4" />
              Edit Profile
            </button>
          </div>

          {/* Quick Stats */}
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                My Posts
              </p>
              <p className="mt-0.5 text-lg font-bold text-slate-900">
                {myPosts.length}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Communities
              </p>
              <p className="mt-0.5 text-lg font-bold text-slate-900">
                {joinedCommunities.length}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                My RSVPs
              </p>
              <p className="mt-0.5 text-lg font-bold text-slate-900">
                {myRsvps.length}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Saved
              </p>
              <p className="mt-0.5 text-lg font-bold text-slate-900">
                {savedPosts.length}
              </p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-6 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab('posts')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition sm:flex-none ${
              activeTab === 'posts'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700'
            }`}
          >
            <FileText className="h-4 w-4" />
            My Posts ({myPosts.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('communities')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition sm:flex-none ${
              activeTab === 'communities'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700'
            }`}
          >
            <Building2 className="h-4 w-4" />
            Communities ({joinedCommunities.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rsvps')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition sm:flex-none ${
              activeTab === 'rsvps'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700'
            }`}
          >
            <Calendar className="h-4 w-4" />
            My RSVPs ({myRsvps.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('saved')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition sm:flex-none ${
              activeTab === 'saved'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700'
            }`}
          >
            <Bookmark className="h-4 w-4" />
            Saved ({savedPosts.length})
          </button>
        </div>

        {/* Tab Content */}
        <div className="mt-4">
          {activeTab === 'posts' ? (
            myPosts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-blue-200 bg-white px-6 py-14 text-center">
                <FileText className="mx-auto h-10 w-10 text-blue-300" />
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  No posts yet
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Share an update, event, or local business with your hometown.
                </p>
                <Link
                  href="/create"
                  className="mt-4 inline-flex rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Create Your First Post
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {myPosts.map((post) => {
                  const postId = String(post._id || post.id);
                  const badge = getPostBadge(post.type || post.postType || post.category);
                  const BadgeIcon = badge.icon;
                  const imageUrl = getImageUrl(post.image || post.imageUrl);

                  return (
                    <article
                      key={postId}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                            >
                              <BadgeIcon className="h-3 w-3" />
                              {badge.label}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                              <Clock className="h-3 w-3" />
                              {formatDate(post.createdAt)}
                            </span>
                          </div>

                          <Link href={`/posts/${postId}`} className="block">
                            <h3 className="mt-2 text-base font-bold text-slate-900 transition hover:text-blue-700">
                              {post.title || 'Community Post'}
                            </h3>
                          </Link>
                          <p className="mt-1 text-sm text-slate-600">
                            {post.content}
                          </p>

                          {imageUrl && (
                            <Link href={`/posts/${postId}`} className="block">
                              <img
                                src={imageUrl}
                                alt={post.title || 'Post image'}
                                className="mt-3 max-h-60 rounded-xl border border-slate-100 object-cover transition hover:opacity-95"
                              />
                            </Link>
                          )}

                          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Heart className="h-3.5 w-3.5 text-rose-500" />
                              {post.likes?.length || 0} likes
                            </span>
                            <Link
                              href={`/posts/${postId}`}
                              className="inline-flex items-center gap-1 transition hover:text-blue-600"
                            >
                              <MessageSquare className="h-3.5 w-3.5 text-blue-500" />
                              {post.comments?.length || 0} comments
                            </Link>
                            <Link
                              href={`/posts/${postId}`}
                              className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                            >
                              View Post <ArrowRight className="h-3 w-3" />
                            </Link>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditPost(post)}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePost(post._id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          ) : activeTab === 'communities' ? (
            joinedCommunities.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-blue-200 bg-white px-6 py-14 text-center">
                <Building2 className="mx-auto h-10 w-10 text-blue-300" />
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  No joined communities yet
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Explore and join local neighborhood hubs.
                </p>
                <Link
                  href="/communities"
                  className="mt-4 inline-flex rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Browse Communities
                </Link>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {joinedCommunities.map((c) => (
                  <Link
                    key={c._id}
                    href={`/communities/${c._id}`}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition group-hover:bg-blue-600 group-hover:text-white">
                          <Building2 className="h-5 w-5" />
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                          <Users className="h-3 w-3 text-blue-500" />
                          {c.memberCount ?? c.members?.length ?? 0}
                        </span>
                      </div>
                      <h3 className="mt-3 text-base font-bold text-slate-900 group-hover:text-blue-700">
                        {c.name}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                        {c.description || 'Local neighborhood community hub.'}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-blue-500" />
                        {c.cityOrVillage || c.city || 'Local'}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-blue-600">
                        Open <ArrowRight className="h-3 w-3" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )
          ) : activeTab === 'rsvps' ? (
            myRsvps.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-blue-200 bg-white px-6 py-14 text-center">
                <Calendar className="mx-auto h-10 w-10 text-blue-300" />
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  No event RSVPs yet
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Mark upcoming events as Going or Interested to track them here.
                </p>
                <Link
                  href="/events"
                  className="mt-4 inline-flex rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Browse Events
                </Link>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {myRsvps.map((ev) => {
                  const evId = String(ev._id || ev.id);
                  const imageUrl = getImageUrl(ev.image || ev.imageUrl);
                  const goingList = ev.rsvps?.going || [];
                  const interestedList = ev.rsvps?.interested || [];
                  const isGoing = goingList.some(
                    (id) => String(id?._id || id) === currentUserId
                  );
                  const isInterested = interestedList.some(
                    (id) => String(id?._id || id) === currentUserId
                  );

                  return (
                    <article
                      key={evId}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[10px] font-semibold text-sky-700">
                            <Calendar className="h-3 w-3" />
                            Event
                          </span>
                          <button
                            type="button"
                            onClick={() => downloadEventIcs(ev)}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" />
                            .ics
                          </button>
                        </div>

                        {imageUrl && (
                          <Link href={`/posts/${evId}`} className="block">
                            <img
                              src={imageUrl}
                              alt={ev.title || 'Event image'}
                              className="mt-3 h-36 w-full rounded-xl border border-slate-100 object-cover transition hover:opacity-95"
                            />
                          </Link>
                        )}

                        <Link href={`/posts/${evId}`} className="block">
                          <h3 className="mt-3 text-base font-bold text-slate-900 transition hover:text-blue-700">
                            {ev.title || 'Community Event'}
                          </h3>
                        </Link>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                          {ev.content || ev.description}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleRsvp(evId, 'going')}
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
                            onClick={() => handleRsvp(evId, 'interested')}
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
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-blue-500" />
                          {formatDate(ev.eventDate || ev.createdAt)}
                        </span>
                        <Link
                          href={`/posts/${evId}`}
                          className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                        >
                          View Details <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          ) : savedPosts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-blue-200 bg-white px-6 py-14 text-center">
              <Bookmark className="mx-auto h-10 w-10 text-blue-300" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                No saved bookmarks yet
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Save posts, events, and local businesses to find them quickly here.
              </p>
              <Link
                href="/explore"
                className="mt-4 inline-flex rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Explore Hub
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {savedPosts.map((post) => {
                const postId = String(post._id || post.id);
                const badge = getPostBadge(post.type || post.postType || post.category);
                const BadgeIcon = badge.icon;
                const imageUrl = getImageUrl(post.image || post.imageUrl);

                return (
                  <article
                    key={postId}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                        >
                          <BadgeIcon className="h-3 w-3" />
                          {badge.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleBookmark(postId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-100"
                          aria-label="Remove bookmark"
                        >
                          <Bookmark className="h-3.5 w-3.5 fill-amber-500" />
                          Saved
                        </button>
                      </div>

                      {imageUrl && (
                        <Link href={`/posts/${postId}`} className="block">
                          <img
                            src={imageUrl}
                            alt={post.title || 'Post image'}
                            className="mt-3 h-36 w-full rounded-xl border border-slate-100 object-cover transition hover:opacity-95"
                          />
                        </Link>
                      )}

                      <Link href={`/posts/${postId}`} className="block">
                        <h3 className="mt-3 text-base font-bold text-slate-900 transition hover:text-blue-700">
                          {post.title || 'Community Post'}
                        </h3>
                      </Link>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                        {post.content || post.description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {formatDate(post.createdAt)}
                      </span>
                      <Link
                        href={`/posts/${postId}`}
                        className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                      >
                        View Details <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Edit Profile Modal */}
      {showEditProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Edit Profile</h3>
              <button
                type="button"
                onClick={() => setShowEditProfile(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
              {/* Avatar Upload */}
              <div className="flex items-center gap-4">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-blue-100 bg-blue-50">
                  {editAvatarUrl ? (
                    <img
                      src={editAvatarUrl}
                      alt="Avatar preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xl font-bold text-blue-600">
                      {editForm.name?.charAt(0)?.toUpperCase() || 'U'}
                    </div>
                  )}
                </div>

                <div>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-60"
                  >
                    {uploadingAvatar ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Camera className="h-3.5 w-3.5" />
                    )}
                    {uploadingAvatar ? 'Uploading...' : 'Change Photo'}
                  </button>
                  <p className="mt-1 text-[11px] text-slate-400">
                    JPG, PNG or WebP up to 5 MB.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  City / Village
                </label>
                <input
                  type="text"
                  value={editForm.city}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, city: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Bio
                </label>
                <textarea
                  rows={3}
                  value={editForm.bio}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, bio: e.target.value }))
                  }
                  placeholder="Tell your neighbors a little about yourself..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditProfile(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingProfile ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Post Modal */}
      {editingPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Edit Post</h3>
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSavePost} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={postForm.title}
                  onChange={(e) =>
                    setPostForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Content
                </label>
                <textarea
                  rows={4}
                  required
                  value={postForm.content}
                  onChange={(e) =>
                    setPostForm((prev) => ({ ...prev, content: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPost(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPost}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingPost ? 'Saving...' : 'Save Post'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}