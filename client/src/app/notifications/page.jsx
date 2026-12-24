'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  Heart,
  MessageSquare,
  Calendar,
  Users,
  Check,
  CheckCheck,
  Clock,
  ArrowRight,
} from 'lucide-react';
import PageHero from '../../components/PageHero';
import { useToast } from '../../components/ToastProvider';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

export default function NotificationsPage() {
  const toast = useToast();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'unread'
  const [markingAll, setMarkingAll] = useState(false);

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const notifyNavbar = () => {
    window.dispatchEvent(new Event('notifications-updated'));
  };

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/notifications`, {
        method: 'GET',
        credentials: 'include',
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error('Failed to load notifications');
      const data = await res.json();
      const list = Array.isArray(data?.notifications)
        ? data.notifications
        : Array.isArray(data)
        ? data
        : [];
      setNotifications(list);
    } catch (err) {
      toast.error(err.message || 'Could not load notifications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleMarkAsRead = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/notifications/${id}/read`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error('Could not mark notification as read');

      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true, read: true } : n))
      );
      notifyNavbar();
    } catch (err) {
      toast.error(err.message || 'Action failed.');
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      const res = await fetch(`${API_BASE}/notifications/read-all`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error('Could not mark all as read');

      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true, read: true })));
      notifyNavbar();
      toast.success('All notifications marked as read.');
    } catch (err) {
      toast.error(err.message || 'Could not update notifications.');
    } finally {
      setMarkingAll(false);
    }
  };

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead && !n.read).length,
    [notifications]
  );

  const filteredNotifications = useMemo(() => {
    if (activeTab === 'unread') {
      return notifications.filter((n) => !n.isRead && !n.read);
    }
    return notifications;
  }, [notifications, activeTab]);

  const getIcon = (type) => {
    const t = (type || '').toLowerCase();
    if (t.includes('like')) return { icon: Heart, color: 'text-rose-600 bg-rose-50' };
    if (t.includes('comment'))
      return { icon: MessageSquare, color: 'text-blue-600 bg-blue-50' };
    if (t.includes('rsvp') || t.includes('event'))
      return { icon: Calendar, color: 'text-sky-600 bg-sky-50' };
    if (t.includes('join')) return { icon: Users, color: 'text-indigo-600 bg-indigo-50' };
    return { icon: Bell, color: 'text-blue-600 bg-blue-50' };
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return 'Recently';
    try {
      return new Date(dateStr).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'Recently';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <PageHero
        badge="Activity Center"
        icon={Bell}
        title="Notifications"
        subtitle="Stay updated when neighbors like your posts, reply to discussions, RSVP to events, or join your communities."
        stats={[
          { label: 'Total', value: notifications.length },
          { label: 'Unread', value: unreadCount },
        ]}
      />

      <div className="mx-auto mt-6 max-w-4xl px-4 sm:px-6 lg:px-8">
        {/* Controls Bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setActiveTab('all')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              onClick={() => setActiveTab('unread')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === 'unread'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              disabled={markingAll}
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-60"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              {markingAll ? 'Updating...' : 'Mark all as read'}
            </button>
          )}
        </div>

        {/* Notifications List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="h-10 w-10 animate-pulse rounded-xl bg-blue-50" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-1/4 animate-pulse rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 bg-white px-6 py-16 text-center">
            <Bell className="mx-auto h-10 w-10 text-blue-300" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              {activeTab === 'unread' ? "You're all caught up!" : 'No notifications yet'}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {activeTab === 'unread'
                ? 'Every notification has been read.'
                : 'Activity from your communities, events, and posts will appear here.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredNotifications.map((n) => {
              const isRead = Boolean(n.isRead || n.read);
              const { icon: Icon, color } = getIcon(n.type);

              return (
                <div
                  key={n._id}
                  className={`flex items-start justify-between gap-4 rounded-xl border p-4 transition ${
                    isRead
                      ? 'border-slate-200 bg-white'
                      : 'border-blue-200 bg-blue-50/40 shadow-sm'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>

                    <div>
                      <p
                        className={`text-sm leading-snug ${
                          isRead ? 'text-slate-700' : 'font-semibold text-slate-900'
                        }`}
                      >
                        {n.message || n.title || 'New community activity'}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-blue-400" />
                          {formatTime(n.createdAt)}
                        </span>
                        {n.link && (
                          <Link
                            href={n.link}
                            className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                          >
                            View <ArrowRight className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>

                  {!isRead && (
                    <button
                      onClick={() => handleMarkAsRead(n._id)}
                      title="Mark as read"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Read
                    </button>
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