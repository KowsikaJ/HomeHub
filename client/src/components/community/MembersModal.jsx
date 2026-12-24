'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function MembersModal({ communityId, isOpen, onClose }) {
  const { user } = useAuth();
  const [members, setMembers] = useState([]);
  const [creatorId, setCreatorId] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadMembers = async () => {
    setLoading(true);
    try {
      const data = await apiRequest(`/communities/${communityId}/members`);
      setMembers(data.members || []);
      setCreatorId(data.creatorId);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) loadMembers();
  }, [isOpen, communityId]);

  if (!isOpen) return null;

  const isCreator = (user?.id || user?._id) === creatorId;

  const handleToggleMod = async (memberId) => {
    try {
      const res = await apiRequest(`/communities/${communityId}/members/${memberId}/role`, {
        method: 'PATCH',
      });
      setMembers((prev) =>
        prev.map((m) =>
          m._id === memberId
            ? { ...m, role: res.isModerator ? 'moderator' : 'member' }
            : m
        )
      );
    } catch (err) {
      alert(err.message || 'Failed to update role.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[80vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">
            Community Members ({members.length})
          </h2>
          <button onClick={onClose} className="text-sm text-gray-500 hover:text-gray-800">
            Close
          </button>
        </div>

        <div className="p-4 overflow-y-auto divide-y">
          {loading ? (
            <p className="text-sm text-gray-500 text-center py-4">Loading members...</p>
          ) : (
            members.map((m) => (
              <div key={m._id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {m.avatar ? (
                    <img
                      src={m.avatar}
                      alt={m.name}
                      className="w-9 h-9 rounded-full object-cover border shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 font-semibold text-sm flex items-center justify-center shrink-0">
                      {(m.name || 'M').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{m.name}</p>
                    <span
                      className={`text-[11px] font-semibold uppercase ${
                        m.role === 'creator'
                          ? 'text-purple-600'
                          : m.role === 'moderator'
                          ? 'text-blue-600'
                          : 'text-gray-400'
                      }`}
                    >
                      {m.role}
                    </span>
                  </div>
                </div>

                {isCreator && m.role !== 'creator' && (
                  <button
                    onClick={() => handleToggleMod(m._id)}
                    className={`text-xs px-2.5 py-1 rounded-lg border font-medium ${
                      m.role === 'moderator'
                        ? 'text-gray-600 hover:bg-gray-100'
                        : 'text-blue-600 border-blue-200 hover:bg-blue-50'
                    }`}
                  >
                    {m.role === 'moderator' ? 'Remove Mod' : 'Make Mod'}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}