'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Heart,
  MessageSquare,
  Bookmark,
  Calendar,
  CalendarPlus,
  Store,
  Sparkles,
  MapPin,
  Clock,
  Check,
  Star,
  Phone,
  Share2,
  Send,
  Trash2,
  Building2,
} from 'lucide-react';
import { useToast } from '../../../components/ToastProvider';
import { downloadEventIcs } from '../../../utils/exportIcs';
import { getImageUrl } from '../../../utils/getImageUrl';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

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

export default function PostDetailPage() {
  const params = useParams();
  const router = useRouter();
  const toast = useToast();
  const postId = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [currentUser, setCurrentUser] = useState(null);
  const [bookmarkedIds, setBookmarkedIds] = useState([]);

  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const currentUserId = String(currentUser?._id || currentUser?.id || '');
  const isAdmin =
    currentUser?.role === 'admin' || currentUser?.isAdmin === true;

  const getHeaders = () => {
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem('user');
      if (raw) {
        const parsed = JSON.parse(raw);
        setCurrentUser(parsed);
        if (Array.isArray(parsed?.bookmarks)) {
          setBookmarkedIds(parsed.bookmarks.map((b) => String(b?._id || b)));
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!postId) return;

    const loadPost = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await fetch(`${API_BASE}/posts/${postId}`, {
          credentials: 'include',
          headers: getHeaders(),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.post) {
          throw new Error(data?.message || 'Post not found');
        }
        setPost(data.post);
      } catch (err) {
        setError(err.message || 'Could not load post.');
      } finally {
        setLoading(false);
      }
    };

    loadPost();
  }, [postId]);

  const handleToggleLike = async () => {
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

      setPost((prev) =>
        prev ? { ...prev, likes: data.post?.likes || prev.likes } : prev
      );
    } catch (err) {
      toast.error(err.message || 'Like update failed.');
    }
  };

  const handleToggleBookmark = async () => {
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
      if (!res.ok) throw new Error(data?.message || 'Could not update bookmark');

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
        data.bookmarked ? 'Saved to bookmarks' : 'Removed from bookmarks'
      );
    } catch (err) {
      toast.error(err.message || 'Bookmark update failed.');
    }
  };

  const handleRsvp = async (status) => {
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
      if (!res.ok) throw new Error(data?.message || 'Could not update RSVP');

      setPost((prev) => (prev ? { ...prev, rsvps: data.rsvps } : prev));
      toast.success(
        data.rsvpStatus
          ? `Marked as ${data.rsvpStatus === 'going' ? 'Going' : 'Interested'}`
          : 'RSVP removed'
      );
    } catch (err) {
      toast.error(err.message || 'RSVP update failed.');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    const text = commentText.trim();
    if (!text) return;

    const token =
      typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!token) {
      toast.error('Please sign in to comment.');
      return;
    }

    setSubmittingComment(true);
    try {
      const res = await fetch(`${API_BASE}/posts/${postId}/comments`, {
        method: 'POST',
        credentials: 'include',
        headers: getHeaders(),
        body: JSON.stringify({ text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || 'Could not post comment');

      if (data.post?.comments) {
        setPost((prev) =>
          prev ? { ...prev, comments: data.post.comments } : prev
        );
      }
      setCommentText('');
      toast.success('Comment posted!');
    } catch (err) {
      toast.error(err.message || 'Could not add comment.');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeletePost = async () => {
    if (!window.confirm('Delete this post permanently?')) return;
    try {
      const res = await fetch(`${API_BASE}/posts/${postId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: getHeaders(),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.message || 'Delete failed');
      }
      toast.success('Post deleted.');
      router.push('/explore');
    } catch (err) {
      toast.error(err.message || 'Could not delete post.');
    }
  };

  const handleShare = async () => {
    const shareUrl =
      typeof window !== 'undefined' ? window.location.href : '';
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Link copied to clipboard!');
    } catch {
      toast.error('Could not copy link.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-12">
        <div className="mx-auto max-w-3xl space-y-4">
          <div className="h-8 w-32 animate-pulse rounded-lg bg-slate-200" />
          <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-20">
        <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Post not found</h2>
          <p className="mt-1 text-sm text-slate-500">
            {error || 'This post may have been deleted or moved.'}
          </p>
          <Link
            href="/explore"
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Explore
          </Link>
        </div>
      </div>
    );
  }

  const category = (post.category || post.type || 'General').toLowerCase();
  const isEvent = category.includes('event');
  const isBusiness = category.includes('business');
  const imageUrl = getImageUrl(post.imageUrl || post.image);
  const authorAvatar = getImageUrl(post.author?.avatar);

  const likes = Array.isArray(post.likes) ? post.likes.map(String) : [];
  const isLiked = Boolean(currentUserId && likes.includes(currentUserId));
  const isBookmarked = bookmarkedIds.includes(String(post._id || post.id));

  const authorId = String(post.author?._id || post.author?.id || post.author || '');
  const canDelete = Boolean(currentUserId && (currentUserId === authorId || isAdmin));

  const goingList = post.rsvps?.going || [];
  const interestedList = post.rsvps?.interested || [];
  const isGoing = goingList.some((id) => String(id?._id || id) === currentUserId);
  const isInterested = interestedList.some(
    (id) => String(id?._id || id) === currentUserId
  );

  const comments = Array.isArray(post.comments) ? post.comments : [];

  return (
    <div className="min-h-screen bg-slate-50 pb-16 pt-8">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        {/* Top Bar */}
        <div className="mb-5 flex items-center justify-between gap-3">
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-blue-300 hover:text-blue-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Explore
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
            {canDelete && (
              <button
                type="button"
                onClick={handleDeletePost}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}
          </div>
        </div>

        {/* Main Post Card */}
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {imageUrl && (
            <div className="max-h-[460px] w-full overflow-hidden bg-slate-100">
              <img
                src={imageUrl}
                alt={post.title || 'Post image'}
                className="h-full w-full object-cover"
              />
            </div>
          )}

          <div className="p-6 sm:p-8">
            {/* Badges */}
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold ${
                  isEvent
                    ? 'border-sky-200 bg-sky-50 text-sky-700'
                    : isBusiness
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                    : 'border-blue-200 bg-blue-50 text-blue-700'
                }`}
              >
                {isEvent ? (
                  <Calendar className="h-3.5 w-3.5" />
                ) : isBusiness ? (
                  <Store className="h-3.5 w-3.5" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {post.category || post.type || 'General'}
              </span>

              {post.community?.name && (
                <Link
                  href={`/communities/${post.community._id || post.community}`}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700"
                >
                  <Building2 className="h-3.5 w-3.5 text-blue-500" />
                  {post.community.name}
                </Link>
              )}

              <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                {formatDate(post.createdAt)}
              </span>
            </div>

            <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {post.title || 'Community Post'}
            </h1>

            {/* Author row */}
            <div className="mt-4 flex items-center gap-3 border-b border-slate-100 pb-5">
              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-blue-100 bg-blue-50">
                {authorAvatar ? (
                  <img
                    src={authorAvatar}
                    alt={post.author?.name || 'Author'}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-sm font-bold text-blue-700">
                    {post.author?.name?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                )}
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {post.author?.name || 'Community Member'}
                </p>
                <p className="text-xs text-slate-500">
                  {post.community?.cityOrVillage || post.community?.city || 'Hometown Hub'}
                </p>
              </div>
            </div>

            {/* Body */}
            <div className="mt-5 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-700">
              {post.content}
            </div>

            {/* Event details */}
            {isEvent && (
              <div className="mt-6 rounded-xl border border-sky-100 bg-sky-50/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1 text-xs text-slate-700">
                    {(post.eventDetails?.date || post.eventDate) && (
                      <p className="flex items-center gap-1.5 font-semibold">
                        <Calendar className="h-4 w-4 text-sky-600" />
                        {post.eventDetails?.date || post.eventDate}
                      </p>
                    )}
                    {(post.eventDetails?.location || post.eventLocation) && (
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-sky-600" />
                        {post.eventDetails?.location || post.eventLocation}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadEventIcs(post)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                  >
                    <CalendarPlus className="h-4 w-4" />
                    Add to Calendar (.ics)
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-sky-100 pt-3">
                  <button
                    type="button"
                    onClick={() => handleRsvp('going')}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      isGoing
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    Going ({goingList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRsvp('interested')}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      isInterested
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'
                    }`}
                  >
                    <Star className="h-3.5 w-3.5" />
                    Interested ({interestedList.length})
                  </button>
                </div>
              </div>
            )}

            {/* Business details */}
            {isBusiness && (
              <div className="mt-6 space-y-1.5 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs text-slate-700">
                {(post.businessDetails?.phone || post.businessPhone) && (
                  <p className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-indigo-600" />
                    {post.businessDetails?.phone || post.businessPhone}
                  </p>
                )}
                {(post.businessDetails?.address || post.businessAddress) && (
                  <p className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-indigo-600" />
                    {post.businessDetails?.address || post.businessAddress}
                  </p>
                )}
                {(post.businessDetails?.hours || post.businessHours) && (
                  <p className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-indigo-600" />
                    {post.businessDetails?.hours || post.businessHours}
                  </p>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleLike}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                    isLiked
                      ? 'border-rose-200 bg-rose-50 text-rose-600'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-rose-50 hover:text-rose-600'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${isLiked ? 'fill-rose-500' : ''}`} />
                  {likes.length} {likes.length === 1 ? 'Like' : 'Likes'}
                </button>
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-600">
                  <MessageSquare className="h-4 w-4 text-blue-500" />
                  {comments.length} {comments.length === 1 ? 'Comment' : 'Comments'}
                </span>
              </div>

              <button
                type="button"
                onClick={handleToggleBookmark}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  isBookmarked
                    ? 'border-amber-300 bg-amber-50 text-amber-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-amber-300'
                }`}
              >
                <Bookmark
                  className={`h-4 w-4 ${isBookmarked ? 'fill-amber-500' : ''}`}
                />
                {isBookmarked ? 'Saved' : 'Save'}
              </button>
            </div>
          </div>
        </article>

        {/* Comments Section */}
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            Comments ({comments.length})
          </h2>

          <form onSubmit={handleAddComment} className="mt-4 flex items-center gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a comment..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
            />
            <button
              type="submit"
              disabled={submittingComment || !commentText.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {submittingComment ? 'Posting...' : 'Post'}
            </button>
          </form>

          <div className="mt-5 space-y-3">
            {comments.length === 0 ? (
              <p className="text-sm text-slate-500">
                No comments yet. Be the first to share your thoughts!
              </p>
            ) : (
              comments.map((c, idx) => {
                const cAvatar = getImageUrl(c.user?.avatar || c.author?.avatar);
                return (
                  <div
                    key={c._id || idx}
                    className="flex gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                  >
                    <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-blue-100">
                      {cAvatar ? (
                        <img
                          src={cAvatar}
                          alt={c.user?.name || c.author?.name || 'User'}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs font-bold text-blue-700">
                          {(c.user?.name || c.author?.name || 'U')
                            .charAt(0)
                            .toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          {c.user?.name || c.author?.name || 'Member'}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {formatDate(c.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-700">
                        {c.text || c.content}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}