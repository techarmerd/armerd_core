import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth, useCan } from '../../auth.jsx';
import { useApi, Loading, ErrorBox, Pill, StatusPill, Kpi } from '../../components/ui.jsx';
import { money, when, titleCase } from '../../format.js';
import { TempPassword, useAdminAction, COUNTRY_FLAG } from './adminKit.jsx';
import { ROLE_NAMES } from './Users.jsx';

const TYPE_LABEL = { player: 'Player', club_admin: 'Club admin', front_desk: 'Front desk', team: 'Armerd team' };

export default function UserDetail() {
  const { id } = useParams();
  const can = useCan();
  const { user: me } = useAuth();
  const { data: u, error, reload } = useApi('/admin/users/' + id);
  const { act, toast, run } = useAdminAction(reload);
  const [temp, setTemp] = useState(null);
  if (error) return <ErrorBox error={error} />;
  if (!u) return <Loading />;
  const self = u.id === me.id;
  const spend = {};
  for (const o of u.orders) if (o.status !== 'CANCELLED') spend[o.club.currency] = (spend[o.club.currency] || 0) + o.totalCents;

  return (
    <>
      <div className="page-head">
        <div><Link to={'/admin/users' + (u.type === 'player' ? '' : '?type=' + u.type)} className="small">Users</Link><h1>{u.name}</h1><span className="muted">{u.email}{u.phone ? ' · ' + u.phone : ''} · joined {when(u.createdAt)}</span></div>
        <div className="row">
          <Pill tone={u.type === 'team' ? 'dark' : u.type === 'player' ? '' : 'blue'}>{TYPE_LABEL[u.type]}</Pill>
          {u.suspended && <Pill tone="warn">Suspended</Pill>}
          {can('users') && !self && <button className="btn" disabled={act.busy} onClick={async () => { const r = await run('Reset password for ' + u.email, `/admin/users/${u.id}/reset-password`, {}); if (r) setTemp({ email: u.email, password: r.tempPassword }); }}>Reset password</button>}
          {can('users') && !self && <button className={'btn ' + (u.suspended ? '' : 'danger')} disabled={act.busy} onClick={() => run((u.suspended ? 'Restore ' : 'Suspend ') + u.email, `/admin/users/${u.id}/suspend`, { suspended: !u.suspended })}>{u.suspended ? 'Restore account' : 'Suspend account'}</button>}
        </div>
      </div>
      <ErrorBox error={act.error} />
      <TempPassword {...(temp || {})} onClose={() => setTemp(null)} />

      <div className="grid g4">
        <Kpi label="Orders" value={u.orders.length >= 20 ? '20+' : u.orders.length} note="Most recent shown below" />
        <Kpi label="Spend" value={Object.keys(spend).length ? Object.entries(spend).map(([c, v]) => money(v, c)).join(' · ') : '—'} note="Excluding cancelled orders" />
        <Kpi label="Clubs as staff" value={u.staff.length} note={u.staff.map((s) => s.club.name).slice(0, 2).join(', ') || 'Not club staff'} />
        <Kpi label="Memberships" value={u.memberships.length} note={u.memberships.filter((m) => m.isMember).length + ' linked as members'} />
      </div>

      <div className="split">
        <div className="stack">
          {u.type === 'team' && (
            <section className="card pad stack">
              <h2>Armerd role</h2>
              <span className="muted small">What this person can change on the admin side.</span>
              <div className="row">
                <Pill tone="dark">{ROLE_NAMES[u.adminRole || 'SUPER']}</Pill>
                {can('team') && !self && <select aria-label="Change role" value={u.adminRole || 'SUPER'} disabled={act.busy} onChange={(e) => run(`Change ${u.email} to ${ROLE_NAMES[e.target.value]}`, `/admin/team/${u.id}`, { adminRole: e.target.value }, { method: 'PATCH' })}>{Object.entries(ROLE_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}
              </div>
            </section>
          )}
          {u.staff.length > 0 && (
            <section className="card pad stack">
              <h2>Club access</h2>
              {u.staff.map((s) => <div key={s.id} className="kv"><Link to={'/admin/clubs/' + s.club.id}>{COUNTRY_FLAG[s.club.country] || ''} {s.club.name}</Link><Pill tone={s.role === 'OWNER' ? 'blue' : ''}>{s.role === 'OWNER' ? 'Club admin' : 'Front desk'}</Pill></div>)}
            </section>
          )}
          {u.memberships.length > 0 && (
            <section className="card pad stack">
              <h2>Club memberships</h2>
              {u.memberships.map((m) => <div key={m.id} className="kv small"><span>{m.club.name} · {m.isMember ? m.memberNo : 'guest'}</span><span className="muted">{m.balanceCents ? `owes ${money(m.balanceCents, m.club.currency)}` : m.storeCreditCents ? `credit ${money(m.storeCreditCents, m.club.currency)}` : ''}</span></div>)}
            </section>
          )}
          <section className="card">
            <div className="card-head"><h2>Orders</h2></div>
            {u.orders.length === 0 && <div className="empty">No orders.</div>}
            {u.orders.map((o) => (
              <Link key={o.id} to={'/admin/orders?q=' + o.number} className="listrow" style={{ textDecoration: 'none' }}>
                <span className="stack" style={{ gap: 2 }}><strong className="mono" style={{ fontWeight: 500 }}>{o.number}</strong><span className="muted small">{o.club.name} · {when(o.createdAt)}</span></span>
                <span className="row" style={{ gap: 10 }}><StatusPill status={o.status} /><span>{money(o.totalCents, o.club.currency)}</span></span>
              </Link>
            ))}
          </section>
        </div>
        <section className="card pad stack">
          <h2>Activity</h2>
          {u.audits.length === 0 && <span className="muted small">Nothing recorded.</span>}
          {u.audits.map((a) => <div key={a.id} className="kv small"><span>{titleCase(a.action.replace(/[._]/g, ' '))}{a.target ? ` · ${a.target}` : ''}{a.reason ? ` · ${a.reason}` : ''}</span><span className="muted">{a.actor?.name || 'System'} · {when(a.createdAt)}</span></div>)}
        </section>
      </div>
      {toast}
    </>
  );
}
