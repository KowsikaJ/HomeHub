'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  PenSquare,
  Image as ImageIcon,
  Calendar,
  Store,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import PageHero from '../../../components/PageHero';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

export default function CreatePostPage() {
  const router = useRouter();
  const [communities, setCommunities] = useState([]);
  const [communityId, setCommunityId] = useState('');
  const [category, setCategory] = useState('General');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [businessPhone, setBusinessPhone] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [businessHours, setBusinessHours] = useState('');
  const [image, setImage] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`${API_BASE}/communities`, { credentials: 'include' })
      .then((res) => res.json())
      .then((data) => {
        const list = Array.isArray(data?.communities)
          ? data.communities
          : Array.isArray(data)
          ? data
          : [];
        setCommunities(list);
        if (list[0]?._id) setCommunityId(list[0]._id);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      const formData = new FormData();
      formData.append('communityId', communityId);
      formData.append('category', category);
      formData.append('title', title);
      formData.append('content', content);
      if (category === 'Event') {
        formData.append('eventDate', eventDate);
        formData.append('eventLocation', eventLocation);
      }
      if (category === 'Local Business') {
        formData.append('businessPhone', businessPhone);
        formData.append('businessAddress', businessAddress);
        formData.append('businessHours', businessHours);
      }
      if (image) formData.append('image', image);

      const res = await fetch(`${API_BASE}/posts`, {
        method: 'POST',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to publish post');
      }

      if (category === 'Event') router.push('/events');
      else if (category === 'Local Business') router.push('/businesses');
      else router.push('/communities');
    } catch (err) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-sky-50/70 to-indigo-100/50 pb-16">
      <PageHero
        badge="Share With Your Neighborhood"
        icon={Sparkles}
        title="Create a Post"
        subtitle="Publish an announcement, community event, question, or local business listing."
      />

      {/* Replaced -mt-6 with mt-8 so the form no longer overlaps the banner */}
      <div className="mx-auto mt-8 max-w-3xl px-4 sm:px-6 lg:px-8">
        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-2xl border border-indigo-100 bg-white p-6 shadow-sm shadow-indigo-200/40 sm:p-8"
        >
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                Community
              </label>
              <select
                required
                value={communityId}
                onChange={(e) => setCommunityId(e.target.value)}
                className="w-full rounded-xl border border-indigo-100 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800 transition focus:border-sky-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-100"
              >
                {communities.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-indigo-100 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800 transition focus:border-sky-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-100"
              >
                <option value="General">General</option>
                <option value="Event">Event</option>
                <option value="Local Business">Local Business</option>
                <option value="News">News</option>
                <option value="Question">Question</option>
                <option value="Alert">Alert</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Give your post a clear, concise title"
              className="w-full rounded-xl border border-indigo-100 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 transition focus:border-sky-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              Description
            </label>
            <textarea
              required
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write the details for your community..."
              className="w-full rounded-xl border border-indigo-100 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 transition focus:border-sky-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-100"
            />
          </div>

          {category === 'Event' && (
            <div className="grid gap-4 rounded-xl border border-indigo-100/80 bg-indigo-50/60 p-4 sm:grid-cols-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-700 sm:col-span-2">
                <Calendar className="h-4 w-4" /> Event Details
              </div>
              <input
                type="text"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                placeholder="Date & time (e.g., 28 Dec, 6:00 PM)"
                className="w-full rounded-xl border border-indigo-100 bg-white px-3.5 py-2 text-sm text-slate-800 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-100"
              />
              <input
                type="text"
                value={eventLocation}
                onChange={(e) => setEventLocation(e.target.value)}
                placeholder="Venue / Location"
                className="w-full rounded-xl border border-indigo-100 bg-white px-3.5 py-2 text-sm text-slate-800 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-100"
              />
            </div>
          )}

          {category === 'Local Business' && (
            <div className="grid gap-4 rounded-xl border border-cyan-200/70 bg-cyan-50/60 p-4 sm:grid-cols-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-cyan-800 sm:col-span-2">
                <Store className="h-4 w-4" /> Business Details
              </div>
              <input
                type="text"
                value={businessPhone}
                onChange={(e) => setBusinessPhone(e.target.value)}
                placeholder="Phone number"
                className="w-full rounded-xl border border-cyan-200/70 bg-white px-3.5 py-2 text-sm text-slate-800 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-100"
              />
              <input
                type="text"
                value={businessHours}
                onChange={(e) => setBusinessHours(e.target.value)}
                placeholder="Opening hours (e.g., 9 AM - 9 PM)"
                className="w-full rounded-xl border border-cyan-200/70 bg-white px-3.5 py-2 text-sm text-slate-800 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-100"
              />
              <input
                type="text"
                value={businessAddress}
                onChange={(e) => setBusinessAddress(e.target.value)}
                placeholder="Full address"
                className="w-full rounded-xl border border-cyan-200/70 bg-white px-3.5 py-2 text-sm text-slate-800 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-100 sm:col-span-2"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-slate-700">
              <ImageIcon className="h-4 w-4 text-sky-600" />
              Cover Image (optional)
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setImage(e.target.files?.[0] || null)}
              className="w-full rounded-xl border border-indigo-100 bg-slate-50/70 px-3 py-2 text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-sky-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-sky-700 transition hover:file:bg-sky-200"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 via-sky-500 to-cyan-500 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-600 hover:via-sky-600 hover:to-cyan-600 disabled:opacity-60"
          >
            <PenSquare className="h-4 w-4" />
            {submitting ? 'Publishing...' : 'Publish Post'}
          </button>
        </form>
      </div>
    </div>
  );
}