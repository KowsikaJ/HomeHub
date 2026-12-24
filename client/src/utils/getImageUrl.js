const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';
const SERVER_BASE = API_BASE.replace(/\/api\/v1\/?$/, '');

export const getImageUrl = (raw) => {
  if (!raw) return null;
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  return `${SERVER_BASE}${raw.startsWith('/') ? '' : '/'}${raw}`;
};