'use client';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import PlaceSearch from './PlaceSearch';
import { distance, type Incident, type Point } from '../lib/hazards';
const HazardMap = dynamic(() => import('./HazardMap'), { ssr: false });
type Route = {
    points: Point[];
    distance: number;
    duration: number;
};
function nearSegment(p: Point, a: Point, b: Point) {
    const scale = Math.cos(p[0] * Math.PI / 180);
    const x = (b[1] - a[1]) * scale, y = b[0] - a[0], u = (p[1] - a[1]) * scale, v = p[0] - a[0];
    const t = Math.max(0, Math.min(1, (u * x + v * y) / (x * x + y * y || 1)));
    return distance(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
}
export default function RoutePlanner({ items }: {
    items: Incident[];
}) {
    const [resetKey, setResetKey] = useState(0);
    const [start, setStart] = useState<Point>();
    const [end, setEnd] = useState<Point>();
    const [routes, setRoutes] = useState<Route[]>([]);
    const [selected, setSelected] = useState(0);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const hazards = (r: Route) => items.filter(i => r.points.some((p, j) => j > 0 && nearSegment(i.position, r.points[j - 1], p) <= 50));
    const risk = (r: Route) => hazards(r).reduce((sum, i) => {
        const severity = i.severity === 'High' ? 5 : i.severity === 'Medium' ? 2 : 1;
        return sum + severity * (Date.now() - i.observedAt <= 86400000 ? 2 : 1);
    }, 0);
    async function calculate() {
        if (!start || !end)
            return;
        setBusy(true);
        setError('');
        setRoutes([]);
        try {
            const res = await fetch('/api/route', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ start, end }) });
            const data = await res.json();
            if (!res.ok)
                throw Error(data.error);
            setRoutes(data.routes.sort((a: Route, b: Route) => risk(a) - risk(b) || a.duration - b.duration));
            setSelected(0);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'Routing failed');
        }
        finally {
            setBusy(false);
        }
    }
    return <div className="report-grid route-grid">
      
      <section className="panel form-panel">
        
        <h2>Choose your journey</h2>
        
        <p className="muted">Search for places or click the map twice to choose your journey.</p>
        
        <PlaceSearch key={`start-${resetKey}`} label="Starting point" point={start} disabled={busy} onPick={p => { setStart(p); setRoutes([]); }}/>
        
        <PlaceSearch key={`end-${resetKey}`} label="Destination" point={end} disabled={busy} onPick={p => { setEnd(p); setRoutes([]); }}/>
        
        <div className="actions">
          
          <button className="primary" disabled={!start || !end || busy} onClick={calculate}>
            
            {busy ? 'Finding routes…' : 'Compare routes'}
          
          </button>
          
          <button className="secondary" disabled={busy || !start || !end} onClick={() => { setStart(end); setEnd(start); setRoutes([]); setResetKey(k => k + 1); }}>Swap</button>
          
          <button className="secondary" disabled={busy} onClick={() => { setResetKey(k => k + 1); setStart(undefined); setEnd(undefined); setRoutes([]); setError(''); }}>Reset</button>
        
        </div>
        
        {error && <p role="alert" className="error">
          {error}
        </p>}
        
        {routes.map((r, i) => <button key={i} className={`route-option ${selected === i ? 'chosen' : ''}`} onClick={() => setSelected(i)}>
          
          <strong>{i === 0 ? 'Lower reported risk' : `Alternative ${i}`}  · 
            {Math.round(r.duration / 60)} min
          </strong>
          
          <small>
            {(r.distance / 1000).toFixed(1)} km · 
            {hazards(r).length} nearby reported hazards
          </small>
          
          <small>{hazards(r).filter(i => i.severity === 'High').length} high severity · {hazards(r).filter(i => Date.now() - i.observedAt > 86400000).length} older reports</small>
        
        </button>)}
        
        {routes[selected] && <div className="route-hazards">
          
          <h3>Reports near selected route</h3>
          
          {hazards(routes[selected]).length ? hazards(routes[selected]).map(i => <p key={i.id}><strong>
              {i.category}
            </strong> · {i.area} · {i.severity}{Date.now() - i.observedAt > 86400000 ? ' · older report' : ''}</p>) : <p>No known reports within 50 m of this route.</p>}
        
        </div>}
        
        <p className="muted">Routes ranked by reported severity and freshness, then duration. Travel estimates exclude live traffic. No reported hazards does not mean a safe route.</p>
      
      </section>
      
      <section className="panel map-panel">
        
        <div className="panel-head">
          
          <h2>Route map</h2>
          
          <small>
            
            {!start ? 'Choose start' : !end ? 'Choose destination' : 'Route endpoints selected'}
          
          </small>
        
        </div>
        
        <HazardMap items={items} point={end ?? start} startPoint={start} route={routes[selected]?.points} alternatives={routes.filter((_, i) => i !== selected).map(r => r.points)} onPick={p => {
            if (busy)
                return;
            if (!start)
                setStart(p);
            else if (!end)
                setEnd(p);
        }}/>
      
      </section>
    
    </div>;
}
