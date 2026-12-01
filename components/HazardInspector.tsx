import type { CSSProperties } from 'react';
import { ArrowUpRight, MapPin, ShieldCheck, Clock, AlertTriangle, CheckCircle } from 'lucide-react';
import { palette, type Incident } from '../lib/hazards';
export function HazardInspector({ incident: i, live, onConfirm, onResolve, onPlan }: {
    incident: Incident;
    live: boolean;
    onConfirm: () => void;
    onResolve?: () => void;
    onPlan: () => void;
}) {
    return <section id="incident-inspector" className="panel inspector">
        
      {i.image ? <div className="inspector-photo">
        <img src={i.image} alt="Submitted hazard photograph"/>
        <div className="photo-caption">COMMUNITY PHOTO · {i.area}</div>
      </div> : <div className="inspector-placeholder" style={{ '--hazard-color': palette[i.category] } as CSSProperties}>
        <AlertTriangle size={44}/>
        <span>INCIDENT DOSSIER</span>
        <small>No photo submitted</small>
      </div>}
        
      <div className="inspector-meta">
        <span className={`severity ${i.severity.toLowerCase()}`}>
          {i.severity}
        </span>
        <span>
          {i.category}
        </span>
        <span>
          {i.id.startsWith('demo') || !live ? 'DEMO' : 'UNVERIFIED'}
        </span>
      </div>
        
      <div className="inspector-body">
        <div className="eyebrow locality">
          <MapPin size={15}/> 
          {i.area}
        </div>
        <h2>{i.category} · {i.area}</h2>
        <p className="inspector-description">
          {i.description}
        </p>
        <div className="inspector-stats">
          <div>
            <small>Supporting reports</small>
            <strong>
              {i.reports}
            </strong>
          </div>
          <div>
            <small>Confirmations</small>
            <strong className="green-text">
              {i.confirmations ?? 0}
            </strong>
          </div>
        </div>
        <p className="timestamp"><Clock size={14}/> Updated {new Date(i.observedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })}</p>
        <div className="inspector-actions">
          <button className="primary" disabled={i.confirmed} onClick={onConfirm}>
            <ShieldCheck size={17}/>
            {i.confirmed ? 'Confirmed by you' : 'Confirm observation'}
          </button>
          <button className="secondary" onClick={onPlan}>Plan route <ArrowUpRight size={16}/></button>
          {onResolve && <button className="secondary" onClick={onResolve}><CheckCircle size={16}/> Mark resolved</button>}
        </div>
        <p className="muted">Community confirmation is not official verification.</p>
      </div>
    
    </section>;
}
