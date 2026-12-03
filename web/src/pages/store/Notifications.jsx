import { Link, useNavigate } from 'react-router-dom';
import { post } from '../../api.js';
import { useApi, Loading, ErrorBox, Empty } from '../../components/ui.jsx';
import { when } from '../../format.js';

export default function Notifications() {
  const { data, error, reload } = useApi('/me/notifications?limit=100');
  const nav = useNavigate();
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const open = async (n) => {
    if (!n.readAt) { await post('/me/notifications/read', { ids: [n.id] }); reload(); }
    if (n.link) nav(n.link);
  };
  return (
    <>
      <div className="page-head">
        <div><h1>Notifications</h1><span className="muted">{data.unread ? `${data.unread} unread` : 'You’re all caught up'} · choose how we reach you in <Link to="/me/account?tab=notifications">your account</Link></span></div>
        {data.unread > 0 && <button className="btn" onClick={async () => { await post('/me/notifications/read', { all: true }); reload(); }}>Mark all read</button>}
      </div>
      {data.items.length === 0 ? <Empty>Nothing yet. Updates about your orders, stringing and returns show up here.</Empty> : (
        <section className="card">
          {data.items.map((n) => (
            <button type="button" key={n.id} className={'listrow' + (n.readAt ? '' : ' on')} onClick={() => open(n)}>
              <span className="stack" style={{ gap: 2 }}><strong style={{ fontWeight: n.readAt ? 500 : 700 }}>{n.title}</strong>{n.body && <span className="muted small">{n.body}</span>}</span>
              <span className="small muted">{when(n.createdAt)}</span>
            </button>
          ))}
        </section>
      )}
    </>
  );
}
