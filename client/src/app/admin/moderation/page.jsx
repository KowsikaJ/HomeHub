'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '../../../services/api';

export default function ModerationQueuePage() {
  const [reports, setReports] = useState([]);
  const [filter, setFilter] = useState('pending');
  const [loading, setLoading] = useState(true);

  const loadReports = async (status) => {
    setLoading(true);
    try {
      const data = await apiRequest(`/reports?status=${status}`);
      setReports(data.reports || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports(filter);
  }, [filter]);

  const handleResolve = async (reportId, action) => {
    try {
      await apiRequest(`/reports/${reportId}/resolve`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      setReports((prev) => prev.filter((r) => r._id !== reportId));
    } catch (err) {
      alert(err.message || 'Action failed');
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Moderation Queue</h1>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="border rounded-lg px-3 py-1.5 text-sm bg-white"
        >
          <option value="pending">Pending</option>
          <option value="removed">Removed</option>
          <option value="dismissed">Dismissed</option>
          <option value="all">All</option>
        </select>
      </div>

      {loading ? (
        <p className="text-gray-500">Loading reports...</p>
      ) : reports.length === 0 ? (
        <div className="bg-white border rounded-xl p-8 text-center text-gray-500">
          No {filter !== 'all' ? filter : ''} reports found.
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((report) => {
            const flaggedComment =
              report.targetType === 'comment' && report.post?.comments
                ? report.post.comments.find((c) => c._id === report.commentId)
                : null;

            return (
              <div
                key={report._id}
                className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-semibold uppercase">
                      {report.targetType}
                    </span>
                    <span className="text-gray-500">
                      in <strong>{report.community?.name || 'Community'}</strong>
                    </span>
                  </div>
                  <span className="text-xs font-medium text-gray-500 capitalize">
                    Status: {report.status}
                  </span>
                </div>

                <p className="text-sm text-gray-800 mb-2">
                  <span className="font-semibold">Reason:</span> {report.reason}
                </p>

                <div className="bg-gray-50 border rounded-lg p-3 text-sm text-gray-700 mb-3">
                  {report.targetType === 'post' ? (
                    <>
                      <p className="font-semibold">{report.post?.title || '[Post deleted]'}</p>
                      <p className="mt-1">{report.post?.content}</p>
                    </>
                  ) : (
                    <p>{flaggedComment?.text || '[Comment deleted]'}</p>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>Reported by {report.reporter?.name || 'Member'}</span>
                  {report.status === 'pending' && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleResolve(report._id, 'dismiss')}
                        className="px-3 py-1.5 border rounded-lg text-gray-700 hover:bg-gray-100"
                      >
                        Dismiss
                      </button>
                      <button
                        onClick={() => handleResolve(report._id, 'remove')}
                        className="px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700"
                      >
                        Remove {report.targetType}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}