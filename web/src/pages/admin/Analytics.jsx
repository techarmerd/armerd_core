import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi, Loading, ErrorBox, Kpi } from '../../components/ui.jsx';
import { BarChart, HBars } from '../../components/Charts.jsx';
import { inrWhole, COUNTRY_NAMES } from '../../format.js';

const inrHB = (v) => inrWhole(v);

export default function Analytics() {
  const [days, setDays] = useState(30);
  const { data: d, error } = useApi('/admin/analytics?days=' + days);
  return (
    <>
      <div className="page-head"><div><div className="sub">Where the money and demand are. Money in INR equivalent; cancelled orders excluded.</div><h1>Analytics</h1></div>
        <div className="chips">{[7, 30, 90].map((n) => <button key={n} className={'chip ' + (days === n ? 'on' : '')} onClick={() => setDays(n)}>Last {n} days</button>)}</div></div>
      <ErrorBox error={error} />
      {!d ? <Loading /> : (
        <>
          <div className="grid g4">
            <Kpi label="GMV" value={inrWhole(d.gmvInrCents)} note={`${d.orders} orders`} />
            <Kpi label="Average order" value={inrWhole(d.aovInrCents)} />
            <Kpi label="Armerd fees" value={inrWhole(d.feesInrCents)} note="On online orders" />
            <Kpi label="New players" value={d.newPlayers} note={`${d.clubsLive} clubs live`} />
          </div>
          <section className="card pad stack">
            <div className="spread"><h2>GMV per day</h2><span className="muted small">{d.days} days</span></div>
            <BarChart data={d.byDay.map((x) => ({ label: x.date.slice(5), value: x.gmvInrCents }))} format={inrHB} height={170} />
          </section>
          <div className="grid g2">
            <section className="card pad stack"><h2>By country</h2><HBars rows={d.byCountry.map((x) => ({ label: COUNTRY_NAMES[x.key] || x.key, value: x.gmvInrCents, note: x.orders + ' orders' }))} format={inrHB} /></section>
            <section className="card pad stack"><h2>By sport</h2><HBars color="var(--ink)" rows={d.bySport.map((x) => ({ label: x.key, value: x.gmvInrCents, note: x.units + ' units' }))} format={inrHB} /></section>
            <section className="card pad stack"><h2>Top clubs</h2><HBars rows={d.byClub.map((x) => ({ label: x.key, value: x.gmvInrCents, note: x.orders + ' orders' }))} format={inrHB} /></section>
            <section className="card pad stack"><h2>Top cities</h2><HBars color="var(--ink)" rows={d.byCity.map((x) => ({ label: x.key, value: x.gmvInrCents, note: x.orders + ' orders' }))} format={inrHB} /></section>
            <section className="card pad stack"><h2>Top products</h2><HBars rows={d.topProducts.map((x) => ({ label: x.key, value: x.gmvInrCents, note: x.units + ' sold' }))} format={inrHB} /></section>
            <section className="card pad stack">
              <h2>How people buy</h2>
              <HBars color="var(--ink)" rows={d.byChannel.map((x) => ({ label: x.key, value: x.orders, note: inrWhole(x.gmvInrCents) }))} />
              <HBars rows={d.byFulfilment.map((x) => ({ label: x.key, value: x.orders, note: inrWhole(x.gmvInrCents) }))} />
            </section>
          </div>
          <div className="grid g2">
            <section className="card pad stack"><h2>What people search for</h2><HBars rows={d.topSearches.map((x) => ({ label: x.q, value: x.searches, note: x.avgResults ? x.avgResults + ' results avg' : 'no results' }))} empty="No searches yet." /></section>
            <section className="card pad stack">
              <div className="spread"><h2>Searches with no results</h2><Link to="/admin/catalogue" className="small">Catalogue</Link></div>
              <span className="muted small">Demand no club stocks yet. Add these to the catalogue and tell clubs.</span>
              <HBars color="var(--warn-ink)" rows={d.noResults.map((x) => ({ label: x.q, value: x.searches }))} empty="Every search found something." />
            </section>
          </div>
        </>
      )}
    </>
  );
}
