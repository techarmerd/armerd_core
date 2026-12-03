// Where a club is and when it's open: what a player needs to collect an order.
export const mapsUrl = (club) => {
  const q = club.lat != null && club.lng != null && !club.addressLine ? `${club.lat},${club.lng}` : [club.name, club.addressLine, club.city].filter(Boolean).join(', ');
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
};

export function ClubContact({ club, compact = false, heading }) {
  if (!club.addressLine && !club.phone && !club.hours) return null;
  return (
    <div className="club-contact stack" style={{ gap: compact ? 4 : 8 }}>
      {heading && <strong>{heading}</strong>}
      {club.addressLine && <span>{club.addressLine}</span>}
      {club.phone && <a href={'tel:' + club.phone.replace(/[^+\d]/g, '')}>{club.phone}</a>}
      {club.hours && <span className="small muted" style={{ whiteSpace: 'pre-line' }}>{club.hours}</span>}
      {club.addressLine && <a className="small" href={mapsUrl(club)} target="_blank" rel="noreferrer">Get directions ↗</a>}
    </div>
  );
}
