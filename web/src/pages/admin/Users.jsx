import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { downloadCsv, api, askReason } from '../../api.js';
import { useAuth, useCan } from '../../auth.jsx';
import { useApi, Loading, ErrorBox, Empty, Pill, Modal, Field, useAction } from '../../components/ui.jsx';
import { money, when, titleCase } from '../../format.js';
import { Tabs, TempPassword, useAdminAction, COUNTRY_FLAG } from './adminKit.jsx';

const TABS = [['player', 'Players'], ['club_admin', 'Club admins'], ['front_desk', 'Front desk'], ['rider', 'Delivery partners'], ['team', 'Armerd team']];
const BLURB = {
  player: 'People who shop. They sign in from the shop header.',
  club_admin: 'Club owners. They run a club’s back office from Club sign in.',
  front_desk: 'Counter staff and managers at clubs. POS, orders, stock and members only.',
  rider: 'Armerd’s delivery partners. Approve and manage them under Delivery.',
  team: 'Armerd staff. Each role limits what they can change.'
};
export const ROLE_NAMES = { SUPER: 'Super admin', OPS: 'Operations', SUPPORT: 'Support', FINANCE: 'Finance' };

export default function Users() {
  const [params, setParams] = useSearchParams();
  const type = TABS.some(([k]) => k === params.get('type')) ? params.get('type') : 'player';
  const [q, setQ] = useState('');
  const [invite, setInvite] = useState(false);
  const [temp, setTemp] = useState(null);
  const can = useCan();
  const { user: me } = useAuth();
  const nav = useNavigate();
  const { data, error, reload } = useApi(`/admin/users?type=${type}&q=${encodeURIComponent(q)}`);
  const exp = useAction();
  const { act, toast, run } = useAdminAction(reload);

  const suspend = (u) => run((u.suspended ? 'Restore ' : 'Suspend ') + u.email, `/admin/users/${u.id}/suspend`, { suspended: !u.suspended });
  const setRole = (u, adminRole) => run(`Change ${u.email} to ${ROLE_NAMES[adminRole]}`, `/admin/team/${u.id}`, { adminRole }, { method: 'PATCH' });
  const resetMfa = (u) => run('Reset two-step sign-in for ' + u.email, `/admin/team/${u.id}/reset-mfa`, {});
  const removeAdmin = (u) => run('Remove Armerd access for ' + u.email, `/admin/team/${u.id}`, {}, { method: 'DELETE' });

  return (
    <>
      <div className="page-head"><div><div className="sub">{BLURB[type]}</div><h1>Users</h1></div>
        <div className="row">
          <input className="input" style={{ width: 250 }} type="search" aria-label="Search users" placeholder="Name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn" disabled={exp.busy} onClick={() => exp.run(() => downloadCsv(`/admin/users?type=${type}&format=csv`, `armerd-${type}.csv`))}>Export CSV</button>
          {type === 'team' && can('team') && <button className="btn primary" onClick={() => setInvite(true)}>Invite team member</button>}
        </div></div>
      <Tabs value={type} onChange={(k) => setParams(k === 'player' ? {} : { type: k })} tabs={TABS.map(([k, l]) => [k, l, data?.counts?.[k]])} />
      <ErrorBox error={error || act.error || exp.error} />
      <TempPassword {...(temp || {})} onClose={() => setTemp(null)} />
      {!data ? <Loading /> : data.users.length === 0 ? <Empty>No {TABS.find(([k]) => k === type)[1].toLowerCase()} match.</Empty> : (
        <div className="card table-wrap">
          <table className="t">
            <thead><tr><th>User</th>{type === 'player' ? <><th>Memberships</th><th className="num">Orders</th></> : type === 'team' ? <th>Role</th> : <th>Club</th>}<th>Joined</th><th /></tr></thead>
            <tbody>{data.users.map((u) => (
              <tr key={u.id} className="clickable" onClick={() => nav('/admin/users/' + u.id)}>
                <td><Link to={'/admin/users/' + u.id} style={{ color: 'var(--ink)', textDecoration: 'none', fontWeight: 500 }}>{u.name}</Link>{u.suspended && <> <Pill tone="warn">Suspended</Pill></>}<div className="small muted">{u.email}{u.phone ? ' · ' + u.phone : ''}</div></td>
                {type === 'player' && <><td className="small">{u.memberOf.length === 0 ? <span className="muted">None</span> : u.memberOf.map((m) => <div key={m.club}>{m.club} · {m.isMember ? m.memberNo : 'guest'}{m.balanceCents ? <span className="muted"> · owes {money(m.balanceCents)}</span> : ''}</div>)}</td><td className="num">{u.orders}</td></>}
                {(type === 'club_admin' || type === 'front_desk') && <td className="small">{u.staffAt.map((s) => <div key={s.clubId}>{COUNTRY_FLAG[s.country] || ''} {s.club}</div>)}</td>}
                {type === 'team' && (
                  <td onClick={(e) => e.stopPropagation()}>
                    {can('team') && u.id !== me.id
                      ? <select aria-label={'Role for ' + u.name} value={u.adminRole || 'SUPER'} disabled={act.busy} onChange={(e) => setRole(u, e.target.value)}>{Object.entries(ROLE_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                      : <Pill tone="dark">{ROLE_NAMES[u.adminRole || 'SUPER']}</Pill>}
                  </td>
                )}
                <td className="muted small">{when(u.createdAt)}</td>
                <td onClick={(e) => e.stopPropagation()}>
                  <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                    {can('users') && u.id !== me.id && <button className={'btn small ' + (u.suspended ? '' : 'danger')} disabled={act.busy} onClick={() => suspend(u)}>{u.suspended ? 'Restore' : 'Suspend'}</button>}
                    {type === 'team' && can('team') && u.id !== me.id && <button className="btn small" disabled={act.busy} onClick={() => resetMfa(u)}>Reset two-step</button>}
                    {type === 'team' && can('team') && u.id !== me.id && <button className="btn small danger" disabled={act.busy} onClick={() => removeAdmin(u)}>Remove</button>}
                  </div>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <InviteModal open={invite} onClose={() => setInvite(false)} onDone={(r, f) => { setInvite(false); reload(); setTemp({ email: f.email, password: r.tempPassword }); }} />
      {toast}
    </>
  );
}

function InviteModal({ open, onClose, onDone }) {
  const [f, setF] = useState({ name: '', email: '', adminRole: 'SUPPORT' });
  const act = useAction();
  const submit = () => act.run(async () => {
    const reason = askReason('Invite ' + f.email + ' to the Armerd team');
    if (!reason) return;
    const r = await api('/admin/team', { method: 'POST', body: { ...f, reason }, reason });
    onDone(r, f); setF({ name: '', email: '', adminRole: 'SUPPORT' });
  });
  return (
    <Modal open={open} onClose={onClose} title="Invite a team member">
      <div className="stack" style={{ gap: 12, minWidth: 'min(460px, 80vw)' }}>
        <Field label="Name"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email"><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Role">
          <select value={f.adminRole} onChange={(e) => setF({ ...f, adminRole: e.target.value })}>{Object.entries(ROLE_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </Field>
        <div className="card pad small muted" style={{ background: '#faf9f5' }}>
          <strong>Super admin</strong> everything · <strong>Operations</strong> clubs, orders, users, catalogue · <strong>Support</strong> orders and users · <strong>Finance</strong> payouts, fees, markets
        </div>
        <ErrorBox error={act.error} />
        <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={act.busy || !f.email || f.name.length < 2} onClick={submit}>Send invite</button></div>
      </div>
    </Modal>
  );
}
