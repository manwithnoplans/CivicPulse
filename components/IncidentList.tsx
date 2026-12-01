import { ArrowUpRight, MapPin } from 'lucide-react';
import { palette, type Incident } from '../lib/hazards';
export default function IncidentList({ items, onSelect }: {
    items: Incident[];
    onSelect: (id: string) => void;
}) {
    return <div className="incident-list">
      {items.length ? items.map(i => (<button className="incident" key={i.id} onClick={() => onSelect(i.id)}>
      
        <span className="incident-symbol" style={{ color: palette[i.category], background: `${palette[i.category]}16` }}>
          <MapPin size={20}/>
        </span>
      
        <span className="incident-copy">
          <strong>{i.category}</strong>
          <small>
            {i.area} · 
            {i.reports} report
            {i.reports === 1 ? '' : 's'}
          </small>
        </span>
      
        <span className={`severity ${i.severity.toLowerCase()}`}>{i.severity}</span>
        <ArrowUpRight size={15}/>
    
      </button>)) : <p className="muted empty">No matching incidents.</p>}
    </div>;
}
