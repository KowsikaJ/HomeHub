'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { apiRequest } from '../../../../services/api';
import MembersModal from '../../../../components/community/MembersModal';

const CATEGORIES = [
  'General',
  'Event',
  'News',
  'Question',
  'Local Business',
  'Alert',
  'Poll',
];

const getImageUrl = (imagePath) => {
  if (!imagePath) return '';
  if (imagePath.startsWith('http') || imagePath.startsWith('data:')) {
    return imagePath;
  }
  const baseUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000')
    .replace(/\/api\/v1\/?$/, '')
    .replace(/\/$/, '');
  const cleanPath = imagePath.replace(/\\/g, '/').replace(/^\/+/, '');
  return `${baseUrl}/${cleanPath}`;
};

export default function CommunityFeedPage() {
  const { id } = useParams();
  const searchParams = useSearchParams();
  const focusedPostId = searchParams.get('postId');

  const [community, setCommunity] = useState(null);
  const [posts, setPosts] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [savedPostIds, setSavedPostIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Members modal state
  const [showMembersModal, setShowMembersModal] = useState(false);

  // Community Rules state
  const [showRules, setShowRules] = useState(false);
  const [editingRules, setEditingRules] = useState(false);
  const [rulesInput, setRulesInput] = useState('');

  // Search, Filter, Sort & Pagination
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // New post form state
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('General');
  const [eventDate, setEventDate] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [businessPhone, setBusinessPhone] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [businessHours, setBusinessHours] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Edit post state
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editCategory, setEditCategory] = useState('General');

  // Comment input map
  const [commentText, setCommentText] = useState({});

  useEffect(() => {
    try {
      const storedUser = localStorage.getItem('user');
      if (storedUser) {
        const parsed = JSON.parse(storedUser);
        setCurrentUser(parsed);
        setSavedPostIds(parsed.savedPosts || []);
      }
    } catch {
      setCurrentUser(null);
    }
  }, []);

  const fetchPosts = useCallback(
    async (pageToLoad = 1, append = false) => {
      const params = new URLSearchParams({
        communityId: id,
        sort: sortBy,
        page: String(pageToLoad),
        limit: '10',
      });
      if (focusedPostId) params.set('postId', focusedPostId);
      if (selectedCategory !== 'All') params.append('category', selectedCategory);
      if (searchQuery.trim()) params.append('search', searchQuery.trim());

      const data = await apiRequest(`/posts?${params.toString()}`);
      const list = Array.isArray(data) ? data : data.posts || [];

      setPosts((prev) => (append ? [...prev, ...list] : list));
      setHasMore(Boolean(data.hasMore));
      setPage(pageToLoad);
    },
    [id, focusedPostId, selectedCategory, sortBy, searchQuery]
  );

  useEffect(() => {
    if (!id) return;

    const loadData = async () => {
      try {
        const commData = await apiRequest(`/communities/${id}`);
        setCommunity(commData);
        await fetchPosts(1, false);
      } catch (err) {
        setError(err.message || 'Failed to load community');
      } finally {
        setLoading(false);
      }
    };

    const timer = setTimeout(loadData, searchQuery ? 300 : 0);
    return () => clearTimeout(timer);
  }, [id, fetchPosts, searchQuery]);

  const handleLoadMore = async () => {
    setLoadingMore(true);
    try {
      await fetchPosts(page + 1, true);
    } catch (err) {
      toast.error(err.message || 'Failed to load more posts');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleToggleJoin = async () => {
    try {
      const res = await apiRequest(`/communities/${id}/join`, { method: 'POST' });
      setCommunity((prev) => ({ ...prev, members: res.members }));
      toast.success(res.isMember ? 'Joined community!' : 'Left community');
    } catch (err) {
      toast.error(err.message || 'Failed to update membership');
    }
  };

  const handleSaveRules = async () => {
    try {
      const parsedRules = rulesInput
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const res = await apiRequest(`/communities/${id}/rules`, {
        method: 'PATCH',
        body: JSON.stringify({ rules: parsedRules }),
      });
      setCommunity((prev) => ({ ...prev, rules: res.rules }));
      setEditingRules(false);
      toast.success('Community rules updated!');
    } catch (err) {
      toast.error(err.message || 'Failed to update rules');
    }
  };

  const handleTogglePin = async (postId) => {
    try {
      const res = await apiRequest(`/posts/${postId}/pin`, { method: 'PATCH' });
      toast.success(res.isPinned ? 'Post pinned to top' : 'Post unpinned');
      await fetchPosts(1, false);
    } catch (err) {
      toast.error(err.message || 'Failed to update pin');
    }
  };

  const handleReport = async (targetType, postId, commentId = null) => {
    const reason = window.prompt(`Why are you reporting this ${targetType}?`);
    if (!reason || !reason.trim()) return;

    try {
      await apiRequest('/reports', {
        method: 'POST',
        body: JSON.stringify({ targetType, postId, commentId, reason }),
      });
      toast.success('Report submitted for moderation.');
    } catch (err) {
      toast.error(err.message || 'Could not submit report.');
    }
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('communityId', id);
      formData.append('title', title);
      formData.append('content', content);
      formData.append('category', category);
      if (category === 'Event') {
        formData.append('eventDate', eventDate);
        formData.append('eventLocation', eventLocation);
      }
      if (category === 'Local Business') {
        formData.append('businessPhone', businessPhone);
        formData.append('businessAddress', businessAddress);
        formData.append('businessHours', businessHours);
      }
      if (category === 'Poll') {
        formData.append(
          'pollOptions',
          JSON.stringify(pollOptions.map((o) => o.trim()).filter(Boolean))
        );
      }
      if (imageFile) formData.append('image', imageFile);

      await apiRequest('/posts', { method: 'POST', body: formData });
      setTitle('');
      setContent('');
      setCategory('General');
      setEventDate('');
      setEventLocation('');
      setBusinessPhone('');
      setBusinessAddress('');
      setBusinessHours('');
      setPollOptions(['', '']);
      setImageFile(null);
      setImagePreview('');
      setShowForm(false);
      toast.success('Post created!');
      await fetchPosts(1, false);
    } catch (err) {
      toast.error(err.message || 'Failed to create post');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVotePoll = async (postId, optionIndex) => {
    try {
      const res = await apiRequest(`/posts/${postId}/vote`, {
        method: 'POST',
        body: JSON.stringify({ optionIndex }),
      });
      setPosts((prev) =>
        prev.map((p) => (p._id === postId ? { ...p, pollOptions: res.pollOptions } : p))
      );
    } catch (err) {
      toast.error(err.message || 'Failed to submit vote');
    }
  };

  const handleToggleLike = async (postId) => {
    try {
      const res = await apiRequest(`/posts/${postId}/like`, { method: 'POST' });
      setPosts((prev) =>
        prev.map((p) => (p._id === postId ? { ...p, likes: res.likes } : p))
      );
    } catch (err) {
      toast.error(err.message || 'Failed to like post');
    }
  };

  const handleRsvp = async (postId, status) => {
    try {
      const res = await apiRequest(`/posts/${postId}/rsvp`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      setPosts((prev) =>
        prev.map((p) => (p._id === postId ? { ...p, rsvps: res.rsvps } : p))
      );
    } catch (err) {
      toast.error(err.message || 'Failed to update RSVP');
    }
  };

  const handleToggleSave = async (postId) => {
    try {
      const res = await apiRequest(`/users/saved/${postId}`, { method: 'POST' });
      setSavedPostIds(res.savedPosts);
      const updatedUser = { ...currentUser, savedPosts: res.savedPosts };
      setCurrentUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      toast.success(res.isSaved ? 'Post saved!' : 'Removed from saved');
    } catch (err) {
      toast.error(err.message || 'Failed to save post');
    }
  };

  const handleAddComment = async (e, postId) => {
    e.preventDefault();
    const text = (commentText[postId] || '').trim();
    if (!text) return;

    try {
      const res = await apiRequest(`/posts/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      const updatedComments = Array.isArray(res) ? res : res.comments || [];
      setPosts((prev) =>
        prev.map((p) => (p._id === postId ? { ...p, comments: updatedComments } : p))
      );
      setCommentText((prev) => ({ ...prev, [postId]: '' }));
      toast.success('Comment added');
    } catch (err) {
      toast.error(err.message || 'Failed to add comment');
    }
  };

  const handleDeleteComment = async (postId, commentId) => {
    try {
      const res = await apiRequest(
        `/posts/${postId}/comments/${commentId}`,
        { method: 'DELETE' }
      );
      const updatedComments = Array.isArray(res) ? res : res.comments || [];
      setPosts((prev) =>
        prev.map((p) => (p._id === postId ? { ...p, comments: updatedComments } : p))
      );
      toast.success('Comment deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete comment');
    }
  };

  const startEdit = (post) => {
    setEditingId(post._id);
    setEditTitle(post.title);
    setEditContent(post.content);
    setEditCategory(post.category || 'General');
  };

  const handleSaveEdit = async (postId) => {
    try {
      const updated = await apiRequest(`/posts/${postId}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editTitle,
          content: editContent,
          category: editCategory,
        }),
      });
      setPosts((prev) => prev.map((p) => (p._id === postId ? updated : p)));
      setEditingId(null);
      toast.success('Post updated');
    } catch (err) {
      toast.error(err.message || 'Failed to update post');
    }
  };

  const handleDeletePost = async (postId) => {
    if (!confirm('Delete this post?')) return;
    try {
      await apiRequest(`/posts/${postId}`, { method: 'DELETE' });
      setPosts((prev) => prev.filter((p) => p._id !== postId));
      toast.success('Post deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete post');
    }
  };

  const renderAvatar = (user, size = 'w-8 h-8') =>
    user?.avatar ? (
      <img
        src={getImageUrl(user.avatar)}
        alt={user.name || 'Avatar'}
        className={`${size} rounded-full object-cover border shrink-0`}
      />
    ) : (
      <div
        className={`${size} rounded-full bg-blue-100 text-blue-700 font-semibold text-xs flex items-center justify-center shrink-0`}
      >
        {(user?.name || 'M').charAt(0).toUpperCase()}
      </div>
    );

  if (loading) return <p className="text-center mt-10">Loading feed...</p>;
  if (error) return <p className="text-center mt-10 text-red-600">{error}</p>;

  const userId = (currentUser?.id || currentUser?._id || '').toString();
  const isAdmin = currentUser?.role === 'admin';
  const creatorId = (
    community?.createdBy?._id ||
    community?.createdBy ||
    community?.creator ||
    ''
  ).toString();
  const isCreator = Boolean(userId && creatorId === userId);
  const isModerator = Boolean(
    userId &&
      (community?.moderators || []).some((m) => (m._id || m).toString() === userId)
  );
  const canModerate = isAdmin || isCreator || isModerator;

  const members = community?.members || [];
  const isMember = userId && members.some((m) => (m?._id || m).toString() === userId);

  return (
    <div className="max-w-3xl mx-auto mt-8 p-6 bg-white rounded-lg shadow">
      <Link href="/communities" className="text-sm text-blue-600 hover:underline">
        ← Back to Communities
      </Link>

      {community && (
        <div className="mt-4 pb-4 border-b flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">{community.name}</h1>
            <p className="text-gray-600">
              {community.cityOrVillage || community.city}
              {community.state ? `, ${community.state}` : ''}
            </p>
            {community.description && (
              <p className="mt-2 text-gray-700">{community.description}</p>
            )}
            <button
              onClick={() => setShowMembersModal(true)}
              className="mt-2 text-xs text-blue-600 hover:underline font-medium"
            >
              {members.length} {members.length === 1 ? 'member' : 'members'}
            </button>
          </div>
          <button
            onClick={handleToggleJoin}
            className={`px-4 py-2 text-sm font-medium rounded border shrink-0 ${
              isMember
                ? 'bg-gray-100 text-gray-700 border-gray-300 hover:bg-red-50 hover:text-red-600 hover:border-red-300'
                : 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
            }`}
          >
            {isMember ? 'Leave Community' : 'Join Community'}
          </button>
        </div>
      )}

      {/* Community Rules Card */}
      {community && (
        <div className="mt-4 border rounded-lg bg-gray-50 p-3">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setShowRules((prev) => !prev)}
              className="text-sm font-semibold text-gray-800 hover:text-blue-600"
            >
              {showRules ? '▼' : '▶'} Community Rules ({(community.rules || []).length})
            </button>
            {(isCreator || isAdmin) && (
              <button
                onClick={() => {
                  setRulesInput((community.rules || []).join('\n'));
                  setEditingRules((prev) => !prev);
                  setShowRules(true);
                }}
                className="text-xs text-blue-600 hover:underline"
              >
                {editingRules ? 'Cancel' : 'Edit Rules'}
              </button>
            )}
          </div>

          {showRules && (
            <div className="mt-3">
              {editingRules ? (
                <div className="space-y-2">
                  <textarea
                    rows={4}
                    placeholder="One rule per line..."
                    className="w-full px-3 py-2 text-sm border rounded bg-white"
                    value={rulesInput}
                    onChange={(e) => setRulesInput(e.target.value)}
                  />
                  <button
                    onClick={handleSaveRules}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded hover:bg-blue-700"
                  >
                    Save Rules
                  </button>
                </div>
              ) : (community.rules || []).length === 0 ? (
                <p className="text-xs text-gray-500">No rules added yet.</p>
              ) : (
                <ol className="list-decimal list-inside space-y-1 text-sm text-gray-700">
                  {community.rules.map((rule, idx) => (
                    <li key={idx}>{rule}</li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>
      )}

      <div className="mt-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-semibold">
              {focusedPostId ? 'Post Details' : 'Community Feed'}
            </h2>
            {focusedPostId && (
              <Link
                href={`/communities/${id}/feed`}
                className="text-xs text-blue-600 hover:underline"
              >
                ← Show all posts
              </Link>
            )}
          </div>
          <button
            onClick={() => setShowForm((prev) => !prev)}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded hover:bg-blue-700"
          >
            {showForm ? 'Cancel' : '+ Add Post'}
          </button>
        </div>

        {/* Search, Sort & Category Filters */}
        {!focusedPostId && (
          <>
            <div className="flex flex-col sm:flex-row gap-2 mb-4">
              <input
                type="text"
                placeholder="Search posts..."
                className="flex-1 px-3 py-2 text-sm border rounded bg-white"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <select
                className="px-3 py-2 text-sm border rounded bg-white"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="newest">Newest</option>
                <option value="liked">Most Liked</option>
                <option value="commented">Most Commented</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2 mb-5">
              {['All', ...CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 text-xs font-medium rounded-full border transition ${
                    selectedCategory === cat
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </>
        )}

        {/* New Post Form */}
        {showForm && (
          <form
            onSubmit={handleCreatePost}
            className="mb-6 p-4 border rounded-lg bg-gray-50 space-y-3"
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Post title"
                className="sm:col-span-2 px-3 py-2 border rounded bg-white"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <select
                className="px-3 py-2 border rounded bg-white"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              required
              rows={3}
              placeholder="Share an update, event, poll, or discussion..."
              className="w-full px-3 py-2 border rounded bg-white"
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />

            {category === 'Event' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Event Date & Time (e.g. Jan 15, 5 PM)"
                  className="px-3 py-2 border rounded bg-white text-sm"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                />
                <input
                  type="text"
                  placeholder="Location / Venue"
                  className="px-3 py-2 border rounded bg-white text-sm"
                  value={eventLocation}
                  onChange={(e) => setEventLocation(e.target.value)}
                />
              </div>
            )}

            {category === 'Local Business' && (
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="Phone Number"
                  className="px-3 py-2 border rounded bg-white text-sm"
                  value={businessPhone}
                  onChange={(e) => setBusinessPhone(e.target.value)}
                />
                <input
                  type="text"
                  placeholder="Address"
                  className="px-3 py-2 border rounded bg-white text-sm"
                  value={businessAddress}
                  onChange={(e) => setBusinessAddress(e.target.value)}
                />
                <input
                  type="text"
                  placeholder="Hours (e.g. 9 AM - 8 PM)"
                  className="px-3 py-2 border rounded bg-white text-sm"
                  value={businessHours}
                  onChange={(e) => setBusinessHours(e.target.value)}
                />
              </div>
            )}

            {category === 'Poll' && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-gray-600">
                  Poll Options (2 to 4):
                </p>
                {pollOptions.map((opt, idx) => (
                  <input
                    key={idx}
                    type="text"
                    placeholder={`Option ${idx + 1}`}
                    className="w-full px-3 py-2 border rounded bg-white text-sm"
                    value={opt}
                    onChange={(e) => {
                      const next = [...pollOptions];
                      next[idx] = e.target.value;
                      setPollOptions(next);
                    }}
                  />
                ))}
                {pollOptions.length < 4 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions((prev) => [...prev, ''])}
                    className="text-xs text-blue-600 hover:underline"
                  >
                    + Add Option
                  </button>
                )}
              </div>
            )}

            <div className="space-y-2">
              <input
                type="file"
                accept="image/*"
                className="block w-full text-sm text-gray-600 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-sm file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  setImageFile(file || null);
                  setImagePreview(file ? URL.createObjectURL(file) : '');
                }}
              />
              {imagePreview && (
                <div className="relative inline-block">
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="max-h-48 rounded border object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setImageFile(null);
                      setImagePreview('');
                    }}
                    className="absolute top-1 right-1 bg-black/60 text-white text-xs px-2 py-0.5 rounded"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded hover:bg-green-700 disabled:opacity-50"
            >
              {submitting ? 'Posting...' : 'Post to Feed'}
            </button>
          </form>
        )}

        {/* Posts List */}
        {posts.length === 0 ? (
          <p className="text-gray-500">No matching posts found.</p>
        ) : (
          <div className="space-y-6">
            {posts.map((post) => {
              const authorId = (post.author?._id || post.author || '').toString();
              const isOwner = userId && (authorId === userId || isAdmin);
              const likes = post.likes || [];
              const likedByMe = userId && likes.some((l) => (l?._id || l).toString() === userId);
              const comments = post.comments || [];
              const isSaved = savedPostIds.some(
                (sid) => (sid?._id || sid).toString() === post._id
              );

              return (
                <div
                  key={post._id}
                  className={`p-4 border rounded-lg ${
                    post.isPinned ? 'border-amber-400 bg-amber-50/40' : ''
                  }`}
                >
                  {editingId === post._id ? (
                    <div className="space-y-2">
                      <div className="grid gap-2 sm:grid-cols-3">
                        <input
                          className="sm:col-span-2 px-3 py-2 border rounded"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                        />
                        <select
                          className="px-3 py-2 border rounded bg-white"
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                        >
                          {CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                      <textarea
                        rows={3}
                        className="w-full px-3 py-2 border rounded"
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleSaveEdit(post._id)}
                          className="px-3 py-1 text-sm text-white bg-green-600 rounded hover:bg-green-700"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1 text-sm border rounded hover:bg-gray-100"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-3">
                          {renderAvatar(post.author)}
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              {post.isPinned && (
                                <span className="px-2 py-0.5 text-[11px] font-semibold bg-amber-200 text-amber-900 rounded-full">
                                  📌 Pinned
                                </span>
                              )}
                              <h3 className="font-semibold text-lg">
                                {post.title || 'Update'}
                              </h3>
                              <span className="px-2 py-0.5 text-[11px] font-medium bg-gray-100 text-gray-600 rounded-full">
                                {post.category || 'General'}
                              </span>
                            </div>
                            <p className="text-xs text-gray-500">
                              By {post.author?.name || 'Member'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 text-xs shrink-0">
                          {canModerate && (
                            <button
                              onClick={() => handleTogglePin(post._id)}
                              className="text-amber-700 hover:underline"
                            >
                              {post.isPinned ? 'Unpin' : 'Pin'}
                            </button>
                          )}
                          {isOwner && (
                            <button
                              onClick={() => startEdit(post)}
                              className="text-blue-600 hover:underline"
                            >
                              Edit
                            </button>
                          )}
                          {(isOwner || canModerate) && (
                            <button
                              onClick={() => handleDeletePost(post._id)}
                              className="text-red-600 hover:underline"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="mt-3 text-gray-700 whitespace-pre-line">
                        {post.content}
                      </p>

                      {/* Poll Live Percentage Bars */}
                      {post.category === 'Poll' &&
                        (post.pollOptions || []).length > 0 &&
                        (() => {
                          const totalVotes = post.pollOptions.reduce(
                            (sum, o) => sum + (o.votes?.length || 0),
                            0
                          );
                          return (
                            <div className="mt-3 space-y-2">
                              {post.pollOptions.map((opt, idx) => {
                                const count = opt.votes?.length || 0;
                                const pct =
                                  totalVotes > 0
                                    ? Math.round((count / totalVotes) * 100)
                                    : 0;
                                const voted =
                                  userId &&
                                  (opt.votes || []).some(
                                    (v) => (v?._id || v).toString() === userId
                                  );
                                return (
                                  <button
                                    key={idx}
                                    onClick={() => handleVotePoll(post._id, idx)}
                                    className={`relative w-full text-left border rounded-md overflow-hidden px-3 py-2 text-sm transition ${
                                      voted
                                        ? 'border-blue-500'
                                        : 'border-gray-300 hover:border-blue-400'
                                    }`}
                                  >
                                    <div
                                      className="absolute inset-y-0 left-0 bg-blue-100 transition-all"
                                      style={{ width: `${pct}%` }}
                                    />
                                    <div className="relative flex items-center justify-between gap-2">
                                      <span className="font-medium text-gray-800">
                                        {opt.text}
                                      </span>
                                      <span className="text-xs text-gray-600 shrink-0">
                                        {pct}% ({count})
                                      </span>
                                    </div>
                                  </button>
                                );
                              })}
                              <p className="text-xs text-gray-400">
                                {totalVotes} total votes
                              </p>
                            </div>
                          );
                        })()}
                        {post.imageUrl && (
                          <img
                            src={getImageUrl(post.imageUrl)}
                            alt={post.title}
                            className="mt-3 w-full max-h-96 object-cover rounded-lg border"
                          />
                        )}

                      {/* Actions */}
                      <div className="mt-4 pt-3 border-t flex items-center justify-between text-sm text-gray-600">
                        <div className="flex items-center gap-4">
                          <button
                            onClick={() => handleToggleLike(post._id)}
                            className={`font-medium ${
                              likedByMe ? 'text-blue-600' : 'hover:text-blue-600'
                            }`}
                          >
                            {likedByMe ? 'Liked' : 'Like'} ({likes.length})
                          </button>
                          <button
                            onClick={() => handleToggleSave(post._id)}
                            className={`font-medium ${
                              isSaved ? 'text-amber-600' : 'hover:text-amber-600'
                            }`}
                          >
                            {isSaved ? 'Saved' : 'Save'}
                          </button>
                          {post.category === 'Event' && (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => handleRsvp(post._id, 'going')}
                                className="text-xs px-2 py-1 rounded border hover:bg-green-50"
                              >
                                Going
                              </button>
                              <button
                                onClick={() => handleRsvp(post._id, 'interested')}
                                className="text-xs px-2 py-1 rounded border hover:bg-blue-50"
                              >
                                Interested
                              </button>
                            </div>
                          )}
                        </div>
                        <button
                          onClick={() => handleReport('post', post._id)}
                          className="text-xs text-gray-400 hover:text-red-500"
                        >
                          Report
                        </button>
                      </div>

                      {/* Comments */}
                      <div className="mt-4 space-y-2">
                        {comments.map((c) => {
                          const cUserId = (c.user?._id || c.user || '').toString();
                          const canDeleteComment =
                            userId && (cUserId === userId || canModerate);
                          return (
                            <div
                              key={c._id}
                              className="flex items-start justify-between gap-2 bg-gray-50 p-2 rounded text-sm"
                            >
                              <div>
                                <span className="font-semibold text-xs text-gray-800">
                                  {c.user?.name || 'Member'}:{' '}
                                </span>
                                <span className="text-gray-700">{c.text}</span>
                              </div>
                              {canDeleteComment && (
                                <button
                                  onClick={() => handleDeleteComment(post._id, c._id)}
                                  className="text-xs text-red-500 hover:underline shrink-0"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          );
                        })}

                        <form
                          onSubmit={(e) => handleAddComment(e, post._id)}
                          className="flex gap-2 mt-2"
                        >
                          <input
                            type="text"
                            placeholder="Write a comment..."
                            className="flex-1 px-3 py-1.5 text-sm border rounded"
                            value={commentText[post._id] || ''}
                            onChange={(e) =>
                              setCommentText((prev) => ({
                                ...prev,
                                [post._id]: e.target.value,
                              }))
                            }
                          />
                          <button
                            type="submit"
                            className="px-3 py-1.5 text-sm text-white bg-blue-600 rounded hover:bg-blue-700"
                          >
                            Send
                          </button>
                        </form>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Load More */}
        {!focusedPostId && hasMore && (
          <div className="mt-6 text-center">
            <button
              onClick={handleLoadMore}
              disabled={loadingMore}
              className="px-4 py-2 text-sm border rounded bg-white hover:bg-gray-50 disabled:opacity-50"
            >
              {loadingMore ? 'Loading...' : 'Load More Posts'}
            </button>
          </div>
        )}
      </div>

      {/* Members Modal */}
      <MembersModal
        communityId={id}
        isOpen={showMembersModal}
        onClose={() => setShowMembersModal(false)}
      />
    </div>
  );
}