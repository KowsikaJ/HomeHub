'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { apiRequest } from '../../services/api';

export default function MembersModal({ communityId, isOpen, onClose }) {
  const [members, setMembers] = useState([]);
  const [creatorId, setCreatorId] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('user');
      if (stored) setCurrentUser(JSON.parse(stored));
    } catch {
      setCurrentUser(null);
    }
  }, []);

  useEffect(() => {
    if (!isOpen || !communityId) return;

    const loadMembers = async () => {
      setLoading(true);
      try {
        const data = await apiRequest(`/communities/${communityId}/members`);
        setMembers(data.members || []);
        setCreatorId(data.creatorId || '');
      } catch (err) {
        toast.error(err.message || 'Failed to load members');
      } finally {
        setLoading(false);
      }
    };

    loadMembers();
  }, [isOpen, communityId]);

  if (!isOpen) return null;

  const userId = (currentUser?.id || currentUser?._id || '').toString();
  const isAdmin = currentUser?.role === 'admin';
  const isCreator = Boolean(userId && creatorId && userId === creatorId);
  const myEntry = members.find((m) => m._id === userId);
  const isModerator = myEntry?.role === 'moderator';
  const canManageRoles = isCreator || isAdmin;
  const canRemoveMembers = isCreator || isAdmin || isModerator;

  const handleToggleRole = async (memberId) => {
    try {
      const res = await apiRequest(
        `/communities/${communityId}/members/${memberId}/role`,
        { method: 'PATCH' }
      );
      setMembers((prev) =>
        prev.map((m) =>
          m._id === memberId
            ? { ...m, role: res.isModerator ? 'moderator' : 'member' }
            : m
        )
      );
      toast.success(res.message || 'Role updated');
    } catch (err) {
      toast.error(err.message || 'Failed to update role');
    }
  };

  const handleRemoveMember = async (memberId, memberName) => {
    if (!confirm(`Remove ${memberName || 'this member'} from the community?`)) return;
    try {
      await apiRequest(`/communities/${communityId}/members/${memberId}`, {
        method: 'DELETE',
      });
      setMembers((prev) => prev.filter((m) => m._id !== memberId));
      toast.success('Member removed from community');
    } catch (err) {
      toast.error(err.message || 'Failed to remove member');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <h3 className="font-semibold text-lg text-gray-900">
            Community Members ({members.length})
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
          >
            &times;
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 flex-1">
          {loading ? (
            <p className="text-sm text-gray-500 text-center py-4">Loading members...</p>
          ) : members.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-4">No members found.</p>
          ) : (
            members.map((member) => {
              const isTargetCreator = member._id === creatorId || member.role === 'creator';
              const isSelf = member._id === userId;

              return (
                <div
                  key={member._id}
                  className="flex items-center justify-between gap-3 p-2 border rounded-lg"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {member.avatar ? (
                      <img
                        src={member.avatar}
                        alt={member.name || 'Member'}
                        className="w-9 h-9 rounded-full object-cover border shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 font-semibold text-xs flex items-center justify-center shrink-0">
                        {(member.name || 'M').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-sm text-gray-900 truncate">
                          {member.name}
                        </p>
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-semibold uppercase rounded ${
                            member.role === 'creator'
                              ? 'bg-amber-100 text-amber-800'
                              : member.role === 'moderator'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {member.role}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 truncate">{member.email}</p>
                    </div>
                  </div>

                  {!isTargetCreator && !isSelf && (
                    <div className="flex items-center gap-2 shrink-0">
                      {canManageRoles && (
                        <button
                          onClick={() => handleToggleRole(member._id)}
                          className="text-xs px-2 py-1 rounded border border-blue-200 text-blue-600 hover:bg-blue-50"
                        >
                          {member.role === 'moderator' ? 'Demote' : 'Make Mod'}
                        </button>
                      )}
                      {canRemoveMembers && (
                        <button
                          onClick={() => handleRemoveMember(member._id, member.name)}
                          className="text-xs px-2 py-1 rounded border border-red-200 text-red-600 hover:bg-red-50"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="px-4 py-3 border-t text-right">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-sm border rounded bg-gray-50 hover:bg-gray-100"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}