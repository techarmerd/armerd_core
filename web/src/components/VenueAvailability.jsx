import { useEffect, useState } from 'react';
import { useApi } from './ui.jsx';
import { optText } from '../format.js';

export default function VenueAvailability({ clubId, productId, variantId, excludeLocationId, compact = false, onClose }) {
  const qs = new URLSearchParams({
    ...(variantId && { variantId }),
    ...(excludeLocationId && { excludeLocationId })
  }).toString();
  const { data, error, loading } = useApi(`/clubs/${clubId}/products/${productId}/availability${qs ? '?' + qs : ''}`);
  const [selectedId, setSelectedId] = useState('');

  useEffect(() => {
    const first = data?.availableVenues?.[0]?.id || '';
    setSelectedId((cur) => (data?.availableVenues?.some((v) => v.id === cur) ? cur : first));
  }, [data]);

  if (loading && !data) return <span className="muted small">Checking other venues…</span>;
  if (error) return <span className="small" style={{ color: 'var(--warn-ink)' }}>{error}</span>;

  const list = data?.availableVenues || [];
  if (list.length === 0) {
    return (
      <div className="stack" style={{ gap: 4 }}>
        <span className="muted small">Out of stock at all other venues.</span>
        {onClose && <button type="button" className="linkbtn small" style={{ alignSelf: 'flex-start' }} onClick={onClose}>Hide</button>}
      </div>
    );
  }

  const picked = list.find((v) => v.id === selectedId) || list[0];
  const useDropdown = (data?.totalClubVenues || 0) > 1 || list.length > 1;
  const u = picked.unit === 'm' ? ' m' : ' left';

  return (
    <div
      className="avail-box"
      style={compact ? { marginTop: 4, minWidth: 210 } : undefined}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="spread" style={{ gap: 8 }}>
        <span className="small muted">
          Available at {list.length} {list.length === 1 ? 'venue' : 'venues'}
        </span>
        {onClose && <button type="button" className="linkbtn small" onClick={onClose}>Hide</button>}
      </div>
      {useDropdown ? (
        <select
          className="input"
          aria-label="Available venues"
          style={compact ? { minHeight: 34, padding: '4px 8px', fontSize: 13 } : undefined}
          value={picked.id}
          onChange={(e) => setSelectedId(e.target.value)}
        >
          {list.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name} ({v.qty}{v.unit === 'm' ? ' m' : ' in stock'})
            </option>
          ))}
        </select>
      ) : (
        <strong className="small">{picked.name} ({picked.qty}{u})</strong>
      )}
      <div className="stack small muted" style={{ gap: 2 }}>
        <span>{picked.location}{picked.city && picked.city !== picked.location ? ` · ${picked.city}` : ''}</span>
        {picked.phone && <span>Phone: {picked.phone}</span>}
        {picked.variants?.length > 1 && (
          <span>
            {picked.variants.map((vr) => `${optText(vr.options) || vr.sku}: ${vr.qty}${vr.unit === 'm' ? ' m' : ''}`).join(' · ')}
          </span>
        )}
      </div>
    </div>
  );
}
