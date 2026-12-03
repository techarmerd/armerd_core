import { useState } from 'react';

// Small dependency-free SVG charts for the admin dashboards.

// Vertical bars over time, with hover details. `data` = [{ label, value }].
export function BarChart({ data, height = 150, format = (v) => v, color = 'var(--blue)' }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(...data.map((d) => d.value), 1);
  const w = 100 / data.length;
  return (
    <div className="chart" style={{ position: 'relative' }}>
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" style={{ width: '100%', height }} role="img" aria-label="Bar chart">
        {data.map((d, i) => {
          const h = Math.max((d.value / max) * (height - 4), d.value > 0 ? 1.5 : 0);
          return <rect key={i} x={i * w + w * 0.12} width={w * 0.76} y={height - h} height={h} rx="0.6" fill={hover === i ? 'var(--ink)' : color} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />;
        })}
      </svg>
      <div className="spread small muted" style={{ marginTop: 4 }}><span>{data[0]?.label}</span><span>{hover != null ? `${data[hover].label}: ${format(data[hover].value)}` : `Peak ${format(max)}`}</span><span>{data[data.length - 1]?.label}</span></div>
    </div>
  );
}

// Horizontal bars for rankings. `rows` = [{ label, value, note? }].
export function HBars({ rows, format = (v) => v, color = 'var(--blue)', empty = 'No data yet.' }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  if (!rows.length) return <span className="muted small">{empty}</span>;
  return (
    <div className="hbars">
      {rows.map((r) => (
        <div key={r.label} className="hbar">
          <div className="spread small"><span style={{ fontWeight: 500 }}>{r.label}</span><span className="muted">{format(r.value)}{r.note ? ' · ' + r.note : ''}</span></div>
          <div className="hbar-track"><div className="hbar-fill" style={{ width: Math.max((r.value / max) * 100, 1.5) + '%', background: color }} /></div>
        </div>
      ))}
    </div>
  );
}
