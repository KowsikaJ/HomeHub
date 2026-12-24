'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Settings,
  User,
  Lock,
  Save,
  Camera,
  Loader2,
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
  MapPin,
} from 'lucide-react';
import { useToast } from '../../components/ToastProvider';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

export default function SettingsPage() {
  const toast = useToast();
  const avatarInputRef = useRef(null);

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState('profile'); // 'profile' | 'security'

  // Profile form state
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: '',
    city: '',
    bio: '',
    avatar: '',
  });

  // Password form state
  const [savingPassword, setSavingPassword] = useState(false);
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    next: false,
    confirm: false,
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const getHeaders = () => {
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  useEffect(() => {
    const loadUser = async () => {
      try {
        setLoading(true);
        const token =
          typeof window !== 'undefined' ? localStorage.getItem('token') : null;

        if (!token) {
          setLoading(false);
          return;
        }

        const res = await fetch(`${API_BASE}/users/me`, {
          credentials: 'include',
          headers: getHeaders(),
        });

        let currentUser = null;
        if (res.ok) {
          const data = await res.json();
          currentUser = data?.user || data;
        } else {
          const raw = localStorage.getItem('user');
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
          setProfileForm({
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
      } catch {
        toast.error('Could not load account settings.');
      } finally {
        setLoading(false);
      }
    };

    loadUser();
  }, []);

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
      const uploadedUrl = data?.url || data?.imageUrl || data?.fileUrl;

      if (!res.ok || !uploadedUrl) {
        throw new Error(data?.message || 'Avatar upload failed');
      }

      setProfileForm((prev) => ({ ...prev, avatar: uploadedUrl }));
      toast.success('Photo uploaded! Click Save Changes to apply.');
    } catch (err) {
      toast.error(err.message || 'Could not upload avatar.');
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!profileForm.name.trim()) {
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
          name: profileForm.name.trim(),
          city: profileForm.city.trim(),
          bio: profileForm.bio.trim(),
          avatar: profileForm.avatar,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Failed to update profile');
      }

      const updatedUser = data?.user || { ...user, ...profileForm };
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      window.dispatchEvent(new Event('storage'));
      toast.success('Profile details updated!');
    } catch (err) {
      toast.error(err.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();

    if (!passwordForm.currentPassword || !passwordForm.newPassword) {
      toast.error('Please fill in all password fields.');
      return;
    }

    if (passwordForm.newPassword.length < 6) {
      toast.error('New password must be at least 6 characters.');
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('New password and confirm password do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch(`${API_BASE}/users/me/password`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getHeaders(),
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Failed to change password');
      }

      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      toast.success('Password updated successfully!');
    } catch (err) {
      toast.error(err.message || 'Could not change password.');
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-12">
        <div className="mx-auto max-w-4xl space-y-4">
          <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-20">
        <div className="mx-auto max-w-md rounded-2xl border border-blue-100 bg-white p-8 text-center shadow-sm">
          <Settings className="mx-auto h-10 w-10 text-blue-500" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            Sign in to access settings
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Update your profile details and keep your account secure.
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

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-sky-600 pb-16 pt-10 text-white">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <Link
            href="/profile"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-100 transition hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Profile
          </Link>
          <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Settings className="h-6 w-6" />
            Account Settings
          </h1>
          <p className="mt-1 text-sm text-blue-100">
            Manage your profile information and update your account password.
          </p>
        </div>
      </div>

      <div className="mx-auto -mt-10 max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-[220px_1fr]">
          {/* Sidebar Navigation */}
          <nav className="flex h-fit flex-row gap-1 rounded-2xl border border-blue-100 bg-white p-2 shadow-sm md:flex-col">
            <button
              type="button"
              onClick={() => setActiveSection('profile')}
              className={`inline-flex flex-1 items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition md:flex-none ${
                activeSection === 'profile'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700'
              }`}
            >
              <User className="h-4 w-4" />
              Profile Details
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('security')}
              className={`inline-flex flex-1 items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition md:flex-none ${
                activeSection === 'security'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700'
              }`}
            >
              <Lock className="h-4 w-4" />
              Password &amp; Security
            </button>
          </nav>

          {/* Main Form Panel */}
          <div className="rounded-2xl border border-blue-100 bg-white p-6 shadow-sm sm:p-8">
            {activeSection === 'profile' ? (
              <form onSubmit={handleSaveProfile} className="space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Profile Details
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    This information will be visible on your posts and comments.
                  </p>
                </div>

                {/* Avatar Upload */}
                <div className="flex items-center gap-4 border-y border-slate-100 py-4">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-blue-200 bg-blue-50">
                    {profileForm.avatar ? (
                      <img
                        src={profileForm.avatar}
                        alt="Avatar preview"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xl font-bold text-blue-600">
                        {profileForm.name?.charAt(0)?.toUpperCase() || 'U'}
                      </div>
                    )}
                    {uploadingAvatar && (
                      <div className="absolute inset-0 flex items-center justify-center bg-slate-900/40">
                        <Loader2 className="h-5 w-5 animate-spin text-white" />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => avatarInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-60"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      {uploadingAvatar ? 'Uploading...' : 'Change Photo'}
                    </button>
                    {profileForm.avatar && (
                      <button
                        type="button"
                        onClick={() =>
                          setProfileForm((prev) => ({ ...prev, avatar: '' }))
                        }
                        className="text-left text-[11px] font-medium text-red-600 hover:underline"
                      >
                        Remove photo
                      </button>
                    )}
                  </div>

                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Email Address
                  </label>
                  <input
                    type="email"
                    disabled
                    value={user.email || ''}
                    className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    Email address cannot be changed.
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.name}
                    onChange={(e) =>
                      setProfileForm((prev) => ({
                        ...prev,
                        name: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    City / Village
                  </label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={profileForm.city}
                      onChange={(e) =>
                        setProfileForm((prev) => ({
                          ...prev,
                          city: e.target.value,
                        }))
                      }
                      placeholder="e.g., Erode"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Bio
                  </label>
                  <textarea
                    rows={3}
                    value={profileForm.bio}
                    onChange={(e) =>
                      setProfileForm((prev) => ({
                        ...prev,
                        bio: e.target.value,
                      }))
                    }
                    placeholder="Tell your neighbors a little about yourself..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={savingProfile || uploadingAvatar}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    {savingProfile ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleChangePassword} className="space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Password &amp; Security
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Keep your Hometown Hub account secure with a strong password.
                  </p>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 text-xs text-blue-800">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <span>
                    Use at least 6 characters. Avoid reusing passwords from other sites.
                  </span>
                </div>

                {/* Current Password */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Current Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPasswords.current ? 'text' : 'password'}
                      required
                      value={passwordForm.currentPassword}
                      onChange={(e) =>
                        setPasswordForm((prev) => ({
                          ...prev,
                          currentPassword: e.target.value,
                        }))
                      }
                      placeholder="Enter your current password"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-10 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowPasswords((prev) => ({
                          ...prev,
                          current: !prev.current,
                        }))
                      }
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                      aria-label="Toggle current password visibility"
                    >
                      {showPasswords.current ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* New Password */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPasswords.next ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={passwordForm.newPassword}
                      onChange={(e) =>
                        setPasswordForm((prev) => ({
                          ...prev,
                          newPassword: e.target.value,
                        }))
                      }
                      placeholder="At least 6 characters"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-10 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowPasswords((prev) => ({
                          ...prev,
                          next: !prev.next,
                        }))
                      }
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                      aria-label="Toggle new password visibility"
                    >
                      {showPasswords.next ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Confirm New Password */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPasswords.confirm ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={passwordForm.confirmPassword}
                      onChange={(e) =>
                        setPasswordForm((prev) => ({
                          ...prev,
                          confirmPassword: e.target.value,
                        }))
                      }
                      placeholder="Re-enter your new password"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-10 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowPasswords((prev) => ({
                          ...prev,
                          confirm: !prev.confirm,
                        }))
                      }
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                      aria-label="Toggle confirm password visibility"
                    >
                      {showPasswords.confirm ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
                  >
                    <Lock className="h-4 w-4" />
                    {savingPassword ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}