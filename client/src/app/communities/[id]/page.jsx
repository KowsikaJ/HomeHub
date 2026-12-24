'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Building2,
  MapPin,
  Calendar,
  Store,
  MessageSquare,
  Clock,
  Plus,
  Sparkles,
  Heart,
  Send,
  Pencil,
  Trash2,
  X,
  Check,
  UserPlus,
  UserCheck,
} from 'lucide-react';
import PageHero from '../../../components/PageHero';
import PageToolbar from '../../../components/PageToolbar';
import { useToast } from '../../../components/ToastProvider';
import { getImageUrl } from '../../../utils/getImageUrl';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

export default function CommunityDetailPage() {
  const params = useParams();
  const communityId = params?.id;
  const toast = useToast();

  const [community, setCommunity] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [currentUserId, setCurrentUserId] = useState('');
  const [joinLoading, setJoinLoading] = useState(false);

  // Comments state
  const [openComments, setOpenComments] = useState({});
  const [commentInputs, setCommentInputs] = useState({});
  const [commentLoading, setCommentLoading] = useState({});

  // Edit state
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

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

  useEffect(() => {
    if (!communityId) return;

    const fetchCommunityData = async () => {
      try {
        setLoading(true);
        setError('');

        const [commRes, postsRes] = await Promise.all([
          fetch(`${API_BASE}/communities/${communityId}`, {
            credentials: 'include',
          }),
          fetch(`${API_BASE}/posts?communityId=${communityId}`, {
            credentials: 'include',
          }),
        ]);

        if (!commRes.ok) throw new Error('Failed to load community details');
        const commData = await commRes.json();
        setCommunity(commData.community || commData);

        if (postsRes.ok) {
          const postsData = await postsRes.json();
          const list = Array.isArray(postsData?.posts)
            ? postsData.posts
            : Array.isArray(postsData)
            ? postsData
            : [];
          setPosts(list);
        }
      } catch (err) {
        setError(err.message || 'Could not load community feed.');
      } finally {
        setLoading(false);
      }
    };

    fetchCommunityData();
  }, [communityId]);

  const isJoined = useMemo(() => {
    if (!currentUserId || !community?.members) return false;
    return community.members.map(String).includes(currentUserId);
  }, [community, currentUserId]);

  const handleToggleJoin = async () => {
    if (!currentUserId) {
      toast.info('Please sign in to join a community.');
      return;
    }

    setJoinLoading(true);
    try {
      const res = await fetch(`${API_BASE}/communities/${communityId}/join`, {
        method: 'POST',
        credentials: 'include',
        headers: getHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Failed to update membership');

      setCommunity((prev) => ({
        ...prev,
        members: data.members || prev.members,
        memberCount:
          data.memberCount ?? (data.members ? data.members.length : prev.memberCount),
      }));
      toast.success(data.isMember ? 'Joined community!' : 'Left community.');
    } catch (err) {
      toast.error(err.message || 'Could not update membership.');
    } finally {
      setJoinLoading(false);
    }
  };

  const handleToggleLike = async (postId) => {
    if (!currentUserId) {
      toast.info('Please sign in to like posts.');
      return;
    }

    setPosts((prev) =>
      prev.map((p) => {
        if (p._id !== postId) return p;
        const likes = (p.likes || []).map(String);
        const alreadyLiked = likes.includes(currentUserId);
        return {
          ...p,
          likes: alreadyLiked
            ? likes.filter((id) => id !== currentUserId)
            : [...likes, currentUserId],
        };
      })
    );

    try {
      const res = await fetch(`${API_BASE}/posts/${postId}/like`, {
        method: 'POST',
        credentials: 'include',
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error('Failed to update like');
      const data = await res.json();
      if (Array.isArray(data?.likes)) {
        setPosts((prev) =>
          prev.map((p) =>
            p._id === postId ? { ...p, likes: data.likes.map(String) } : p
          )
        );
      }
    } catch {
      toast.error('Could not update like. Please try again.');
      const res = await fetch(`${API_BASE}/posts?communityId=${communityId}`, {
        credentials: 'include',
      });
      if (res.ok) {
        const postsData = await res.json();
        setPosts(Array.isArray(postsData?.posts) ? postsData.posts : []);
      }
    }
  };

  const handleAddComment = async (postId) => {
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;
    if (!currentUserId) {
      toast.info('Please sign in to comment.');
      return;
    }

    setCommentLoading((prev) => ({ ...prev, [postId]: true }));
    try {
      const res = await fetch(`${API_BASE}/posts/${postId}/comments`, {
        method: 'POST',
        credentials: 'include',
        headers: getHeaders(),
        body: JSON.stringify({ text, content: text }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Could not post comment');
      }

      const data = await res.json();
      const newComment = data.comment || {
        _id: Date.now().toString(),
        text,
        author: JSON.parse(localStorage.getItem('user') || '{"name":"You"}'),
        createdAt: new Date().toISOString(),
      };

      setPosts((prev) =>
        prev.map((p) =>
          p._id === postId
            ? { ...p, comments: [...(p.comments || []), newComment] }
            : p
        )
      );
      setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
      toast.success('Comment posted!');
    } catch (err) {
      toast.error(err.message || 'Failed to add comment.');
    } finally {
      setCommentLoading((prev) => ({ ...prev, [postId]: false }));
    }
  };

  const startEdit = (post) => {
    setEditingId(post._id);
    setEditTitle(post.title || '');
    setEditContent(post.content || '');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditTitle('');
    setEditContent('');
  };

  const handleSaveEdit = async (postId) => {
    if (!editTitle.trim() || !editContent.trim()) {
      toast.info('Title and content cannot be empty.');
      return;
    }
    setEditSaving(true);
    try {
      const res = await fetch(`${API_BASE}/posts/${postId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getHeaders(),
        body: JSON.stringify({
          title: editTitle.trim(),
          content: editContent.trim(),
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to update post');
      }

      const data = await res.json();
      const updated = data.post || data;
      setPosts((prev) =>
        prev.map((p) =>
          p._id === postId
            ? {
                ...p,
                title: updated.title ?? editTitle.trim(),
                content: updated.content ?? editContent.trim(),
              }
            : p
        )
      );
      cancelEdit();
      toast.success('Post updated successfully!');
    } catch (err) {
      toast.error(err.message || 'Could not save changes.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm('Are you sure you want to delete this post?')) return;
    try {
      const res = await fetch(`${API_BASE}/posts/${postId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: getHeaders(),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to delete post');
      }

      setPosts((prev) => prev.filter((p) => p._id !== postId));
      toast.success('Post deleted.');
    } catch (err) {
      toast.error(err.message || 'Could not delete post.');
    }
  };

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

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (activeTab !== 'all' && (post.category || '').toLowerCase() !== activeTab) {
        return false;
      }
      if (!q) return true;
      return [post.title, post.content, post.author?.name, post.category]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [posts, searchQuery, activeTab]);

  const city = community?.cityOrVillage || community?.city || 'Local Hub';
  const memberCount = community?.members?.length || community?.memberCount || 0;

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <PageHero
        badge={city}
        icon={MapPin}
        title={community?.name || (loading ? 'Loading...' : 'Community Feed')}
        subtitle={
          community?.description ||
          'Updates, events, local businesses, and discussions from this neighborhood.'
        }
        stats={[
          { label: 'Members', value: memberCount },
          { label: 'Posts', value: posts.length },
        ]}
      />

      <div className="mx-auto mt-6 max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/communities"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-blue-700 shadow-sm transition hover:bg-blue-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Communities
          </Link>

          <div className="flex items-center gap-2">
            <button
              disabled={joinLoading}
              onClick={handleToggleJoin}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold shadow-sm transition disabled:opacity-60 ${
                isJoined
                  ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                  : 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {isJoined ? (
                <>
                  <UserCheck className="h-3.5 w-3.5" />
                  Joined
                </>
              ) : (
                <>
                  <UserPlus className="h-3.5 w-3.5" />
                  Join Community
                </>
              )}
            </button>

            <Link
              href="/communities/create"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <Plus className="h-4 w-4 text-blue-600" />
              New Post
            </Link>
          </div>
        </div>

        <PageToolbar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search posts in this community..."
          activeTab={activeTab}
          onTabChange={setActiveTab}
          tabs={[
            { id: 'all', label: 'All Posts' },
            { id: 'event', label: 'Events' },
            { id: 'local business', label: 'Businesses' },
            { id: 'general', label: 'General' },
          ]}
        />

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Sparkles className="h-4 w-4 text-blue-600" />
            Community Feed
          </h2>
          <span className="text-xs font-medium text-slate-500">
            {filteredPosts.length} {filteredPosts.length === 1 ? 'post' : 'posts'}
          </span>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="mb-3 h-4 w-24 animate-pulse rounded bg-blue-50" />
                <div className="mb-2 h-5 w-1/2 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 bg-white px-6 py-16 text-center">
            <MessageSquare className="mx-auto h-10 w-10 text-blue-300" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">No posts found</h3>
            <p className="mt-1 text-sm text-slate-500">
              {searchQuery || activeTab !== 'all'
                ? 'Try clearing your search or switching the filter tab.'
                : 'Be the first to share an update in this community!'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredPosts.map((post) => {
              const cat = (post.category || 'General').toLowerCase();
              const isEvent = cat === 'event';
              const isBusiness = cat === 'local business';
              const imgSrc = getImageUrl(post.imageUrl || post.image);
              const likes = (post.likes || []).map(String);
              const isLiked = currentUserId && likes.includes(currentUserId);
              const comments = post.comments || [];
              const isCommentsOpen = Boolean(openComments[post._id]);
              const authorId = String(
                post.author?._id || post.author?.id || post.author || ''
              );
              const isAuthor = currentUserId && authorId && currentUserId === authorId;
              const initials = (post.author?.name || 'M')
                .split(' ')
                .map((w) => w[0])
                .slice(0, 2)
                .join('')
                .toUpperCase();

              return (
                <article
                  key={post._id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-blue-200 hover:shadow-md"
                >
                  {imgSrc && (
                    <Link href={`/posts/${post._id}`} className="block">
                      <div className="relative h-56 w-full overflow-hidden bg-slate-100">
                        <img
                          src={imgSrc}
                          alt={post.title}
                          className="h-full w-full object-cover transition hover:opacity-95"
                        />
                      </div>
                    </Link>
                  )}

                  <div className="p-5 sm:p-6">
                    {/* Top Meta & Author Controls */}
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                          isEvent
                            ? 'border-blue-200 bg-blue-50 text-blue-700'
                            : isBusiness
                            ? 'border-sky-200 bg-sky-50 text-sky-700'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        {isEvent ? (
                          <Calendar className="h-3.5 w-3.5" />
                        ) : isBusiness ? (
                          <Store className="h-3.5 w-3.5" />
                        ) : (
                          <Building2 className="h-3.5 w-3.5" />
                        )}
                        {post.category || 'General'}
                      </span>

                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                          <Clock className="h-3.5 w-3.5 text-blue-400" />
                          {formatDate(post.createdAt)}
                        </span>

                        {isAuthor && editingId !== post._id && (
                          <div className="ml-2 flex items-center gap-1">
                            <button
                              onClick={() => startEdit(post)}
                              title="Edit post"
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-blue-50 hover:text-blue-600"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeletePost(post._id)}
                              title="Delete post"
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Inline Edit Form or Post Content */}
                    {editingId === post._id ? (
                      <div className="space-y-3 rounded-xl border border-blue-100 bg-blue-50/40 p-4">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full rounded-lg border border-blue-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                        />
                        <textarea
                          rows={3}
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="w-full rounded-lg border border-blue-200 bg-white px-3.5 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={cancelEdit}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                          >
                            <X className="h-3.5 w-3.5" /> Cancel
                          </button>
                          <button
                            disabled={editSaving}
                            onClick={() => handleSaveEdit(post._id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" />
                            {editSaving ? 'Saving...' : 'Save'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <Link href={`/posts/${post._id}`} className="block">
                          <h3 className="text-lg font-bold text-slate-900 transition hover:text-blue-700">
                            {post.title}
                          </h3>
                        </Link>
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                          {post.content}
                        </p>
                      </>
                    )}

                    {/* Extra Event Info Pill */}
                    {isEvent && (post.eventDetails?.date || post.eventDetails?.location) && (
                      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg bg-blue-50/60 px-3.5 py-2.5 text-xs text-slate-700">
                        {post.eventDetails?.date && (
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <Clock className="h-3.5 w-3.5 text-blue-600" />
                            {post.eventDetails.date}
                          </span>
                        )}
                        {post.eventDetails?.location && (
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <MapPin className="h-3.5 w-3.5 text-blue-600" />
                            {post.eventDetails.location}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Interactive Footer: Author + Like + Comment */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                      <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-[10px] font-bold text-blue-700">
                          {initials}
                        </span>
                        {post.author?.name || 'Community Member'}
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleToggleLike(post._id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                            isLiked
                              ? 'border border-rose-200 bg-rose-50 text-rose-600'
                              : 'border border-slate-200 bg-white text-slate-600 hover:bg-rose-50 hover:text-rose-600'
                          }`}
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${
                              isLiked ? 'fill-rose-500 text-rose-500' : ''
                            }`}
                          />
                          {likes.length}
                        </button>

                        <button
                          onClick={() =>
                            setOpenComments((prev) => ({
                              ...prev,
                              [post._id]: !prev[post._id],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-blue-50 hover:text-blue-700"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          {comments.length}
                        </button>
                      </div>
                    </div>

                    {/* Expandable Comments Section */}
                    {isCommentsOpen && (
                      <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                        {comments.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            No comments yet. Start the conversation!
                          </p>
                        ) : (
                          <div className="space-y-2.5">
                            {comments.map((c, idx) => (
                              <div
                                key={c._id || idx}
                                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-sm"
                              >
                                <div className="mb-0.5 flex items-center justify-between">
                                  <span className="font-semibold text-slate-800">
                                    {c.author?.name || 'Member'}
                                  </span>
                                  <span className="text-[11px] text-slate-400">
                                    {c.createdAt ? formatDate(c.createdAt) : 'Just now'}
                                  </span>
                                </div>
                                <p className="text-slate-600">{c.text || c.content}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={commentInputs[post._id] || ''}
                            onChange={(e) =>
                              setCommentInputs((prev) => ({
                                ...prev,
                                [post._id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleAddComment(post._id);
                            }}
                            placeholder="Write a comment..."
                            className="flex-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                          />
                          <button
                            disabled={commentLoading[post._id]}
                            onClick={() => handleAddComment(post._id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
                          >
                            <Send className="h-3.5 w-3.5" />
                            Send
                          </button>
                        </div>
                      </div>
                    )}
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