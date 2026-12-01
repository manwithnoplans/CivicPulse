import { Activity, Compass, ArrowUpRight, MapPin } from 'lucide-react';
import { briefing, palette, type Incident } from '../lib/hazards';
import type { Hotspot } from '../lib/clustering';
import IncidentList from './IncidentList';
export function CityConditions({ items, zones, loading, readError, onSelect }: {
    items: Incident[];
    zones: Hotspot[];
    loading: boolean;
    readError: string;
    onSelect: (id: string) => void;
}) {
    const groups = [...new Set(items.map(i => i.area))].map(area => ({ area, items: items.filter(i => i.area === area) })).sort((a, b) => b.items.filter(i => i.severity === 'High').length - a.items.filter(i => i.severity === 'High').length || b.items.length - a.items.length);
    const counts = [...new Set(items.map(i => i.category))].map(category => ({ category, count: items.filter(i => i.category === category).length })).sort((a, b) => b.count - a.count);
    return <div className="conditions-grid">
        
      <section className="panel brief conditions-brief">
        <div className="eyebrow"><Compass size={17}/> CITY BRIEFING / REPORT INTELLIGENCE</div>
        <h2>Today's outlook</h2>
        <p>
          {loading ? 'Loading community reports…' : readError ? 'Latest data is unavailable.' : briefing(items)}
        </p>
        <span className="muted">Based on community reports, not live weather or traffic sensors.</span>
      </section>
        
      <section className="panel condition-card">
        <div className="eyebrow"><Activity size={15}/> SPATIAL CONCENTRATIONS</div>
        <strong className="big-number amber-text">
          {zones.length}
        </strong>
        <h3>Reported hotspots</h3>
        <p className="muted">DBSCAN · 500 m neighbourhood · at least 3 distinct incidents.</p>
      </section>
        
      <section className="panel condition-card area-matrix">
        <div className="panel-head">
          <div>
            <h2>Locality conditions</h2>
            <small>Active community observations by area</small>
          </div>
          <MapPin size={19}/>
        </div>
        {groups.length ? groups.map(g => <button className="area-row" key={g.area} onClick={() => onSelect(g.items.find(i => i.severity === 'High')?.id ?? g.items[0].id)}>
          <div>
            <strong>
              {g.area}
            </strong>
            <small>{g.items.length} incident{g.items.length === 1 ? '' : 's'}</small>
          </div>
          <span className={g.items.some(i => i.severity === 'High') ? 'red-text' : 'muted'}>{g.items.filter(i => i.severity === 'High').length} high</span>
          <ArrowUpRight size={16}/>
        </button>) : <p className="muted empty">No matching reports for this selection.</p>}
      </section>
        
      <section className="panel condition-card">
        <div className="panel-head">
          <div>
            <h2>Hazard distribution</h2>
            <small>By distinct active incident</small>
          </div>
        </div>
        {counts.length ? counts.map(c => <div className="category-row" key={c.category}>
          <div>
            <span>
              {c.category}
            </span>
            <strong>
              {c.count}
            </strong>
          </div>
          <div className="bar-track">
            <span style={{ width: `${c.count / Math.max(items.length, 1) * 100}%`, background: palette[c.category] }}/>
          </div>
        </div>) : <p className="muted empty">No incident data.</p>}
      </section>
        
      <section className="panel feed conditions-feed">
        <div className="panel-head">
          <div>
            <h2>Recent field reports</h2>
            <small>Tap a report to inspect it on the map</small>
          </div>
        </div>
        <IncidentList items={items.slice(0, 8)} onSelect={onSelect}/>
      </section>
    
    </div>;
}
