import { Link } from 'react-router-dom';
import { useClub } from '../../components/Layouts.jsx';
import { useClubApi } from '../../clubApi.js';
import { ErrorBox, useAction, Pill } from '../../components/ui.jsx';

export default function Setup() {
  const { club, reloadClub, base } = useClub();
  const capi = useClubApi();
  const { busy, error, run } = useAction();
  const act = (fn) => run(async () => { await fn(); await reloadClub(); });

  const actions = {
    details: null,
    sports: <Link className="btn small" to={base + '/team'}>Edit</Link>,
    location: <Link className="btn small primary" to={base + '/team'}>Set location</Link>,
    payments: <button className="btn small primary" disabled={busy} onClick={() => act(() => capi.post('/payments/connect'))}>Connect payouts</button>,
    inventory: <><Link className="btn small primary" to={base + '/inventory/import'}>Import a sheet</Link><Link className="btn small" to={base + '/inventory/new'}>Add one product</Link></>,
    staff: <Link className="btn small" to={base + '/team'}>Add venues</Link>,
    members: <Link className="btn small" to={base + '/members'}>Import members</Link>
  };
  const ready = club.checklist.filter((i) => i.required).every((i) => i.done);

  return (
    <>
      <div className="page-head">
        <div><div className="sub">Most clubs finish in under an hour</div><h1>Set up your pro shop</h1></div>
      </div>
      <ErrorBox error={error} />
      <div className="card">
        {club.checklist.map((item, i) => (
          <div key={item.key} className="listrow" style={{ cursor: 'default' }}>
            <div className="row">
              <span className={'dot ' + (item.done ? 'done' : '')} aria-hidden="true" />
              <div className="stack" style={{ gap: 2 }}>
                <strong>{i + 1}. {item.label}</strong>
                <span className="muted small">{item.detail || (item.required ? 'Required to go live' : 'Optional')}</span>
              </div>
            </div>
            <div className="row">{item.done ? <Pill tone="blue">Done</Pill> : actions[item.key]}</div>
          </div>
        ))}
      </div>
      <div className="card pad spread">
        <div className="stack" style={{ gap: 4 }}>
          <h2>{club.status === 'REVIEW' ? 'Submitted for review' : 'Go live'}</h2>
          <span className="muted">{club.status === 'REVIEW' ? 'Armerd reviews new stores within one business day. We’ll email you when it’s open.' : 'Going live publishes your store link so players can shop and sign up.'}</span>
        </div>
        {club.status === 'ONBOARDING' && <button className="btn accent big" disabled={!ready || busy} onClick={() => act(() => capi.post('/submit'))}>Submit for review</button>}
      </div>
    </>
  );
}
