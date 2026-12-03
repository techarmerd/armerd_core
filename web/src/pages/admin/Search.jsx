import { Link, useSearchParams } from 'react-router-dom';
import { useApi, Loading, ErrorBox, Empty, Pill } from '../../components/ui.jsx';
import { titleCase } from '../../format.js';

// One search across clubs, people and orders.
export default function Search() {
  const [params] = useSearchParams();
  const q = params.get('q') || '';
  const { data, error } = useApi(q.trim().length >= 2 ? '/admin/search?q=' + encodeURIComponent(q.trim()) : null);
  if (error) return <ErrorBox error={error} />;
  const none = data && !data.clubs.length && !data.users.length && !data.orders.length;
  return (
    <>
      <div className="page-head"><div><div className="sub">Clubs, people and orders</div><h1>Search: {q}</h1></div></div>
      {q.trim().length < 2 && <Empty>Type at least two characters in the search box.</Empty>}
      {q.trim().length >= 2 && !data && <Loading />}
      {none && <Empty>Nothing found for “{q}”.</Empty>}
      {data?.clubs.length > 0 && <section className="card"><div className="card-head"><h2>Clubs</h2></div>{data.clubs.map((c) => <Link key={c.id} to={'/admin/clubs/' + c.id} className="listrow" style={{ textDecoration: 'none' }}><span className="stack" style={{ gap: 2 }}><strong>{c.name}</strong><span className="muted small">{c.city} · {c.country}</span></span><Pill tone={c.status === 'LIVE' ? 'lime' : ''}>{titleCase(c.status)}</Pill></Link>)}</section>}
      {data?.users.length > 0 && <section className="card"><div className="card-head"><h2>People</h2></div>{data.users.map((u) => <Link key={u.id} to={'/admin/users/' + u.id} className="listrow" style={{ textDecoration: 'none' }}><span className="stack" style={{ gap: 2 }}><strong>{u.name}</strong><span className="muted small">{u.email}</span></span><Pill>{u.type}</Pill></Link>)}</section>}
      {data?.orders.length > 0 && <section className="card"><div className="card-head"><h2>Orders</h2></div>{data.orders.map((o) => <Link key={o.id} to={'/admin/orders?q=' + o.number} className="listrow" style={{ textDecoration: 'none' }}><span className="stack" style={{ gap: 2 }}><strong className="mono">{o.number}</strong><span className="muted small">{o.customer} · {o.club}</span></span><Pill>{titleCase(o.status)}</Pill></Link>)}</section>}
    </>
  );
}
