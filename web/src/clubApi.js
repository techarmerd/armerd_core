import { api, askReason } from './api.js';
import { useClub } from './components/Layouts.jsx';

// Club-scoped calls. When an Armerd admin is viewing the club, writes ask for a reason first.
export function useClubApi(clubOverride) {
  const ctx = useClub();
  const club = clubOverride || ctx?.club;
  const prefix = '/clubs/' + club?.id;
  const write = (method) => async (path, body) => {
    let reason;
    if (club?.viaAdmin) {
      reason = askReason(method + ' ' + path);
      if (!reason) throw new Error('Cancelled: a reason is required for admin changes');
    }
    return api(prefix + path, { method, body, reason });
  };
  return { prefix, get: (path) => api(prefix + path), post: write('POST'), patch: write('PATCH'), del: write('DELETE') };
}
