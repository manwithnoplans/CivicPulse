'use client';
import { useState, type FormEvent } from 'react';
import { categories, center, candidates, suggestCategory, distance, type Category, type Incident, type Point, type Severity } from '../lib/hazards';
import dynamic from 'next/dynamic';
import { newId } from '../lib/ids';
const HazardMap = dynamic(() => import('./HazardMap'), { ssr: false, loading: () => <div className="map-canvas">Loading map…</div> });
export default function ReportForm({ items, onSave, busy = false }: {
    items: Incident[];
    busy?: boolean;
    onSave: (incident: Incident, existing?: string) => void;
}) {
    const [description, setDescription] = useState('');
    const [category, setCategory] = useState<Category>('Other');
    const [area, setArea] = useState('');
    const [severity, setSeverity] = useState<Severity>('Medium');
    const [point, setPoint] = useState<Point | undefined>();
    const [image, setImage] = useState<string>();
    const [error, setError] = useState('');
    const matches = point ? candidates(items, category, point) : [];
    const [match, setMatch] = useState('');
    const [analysis, setAnalysis] = useState<{ method: string; matches: { id: string; score: number }[] }>();
    const [analyzing, setAnalyzing] = useState(false);
    const [analysisNote, setAnalysisNote] = useState('');
    async function analyze() {
        if (!description.trim()) { setAnalysisNote('Enter a description first.'); return; }
        setAnalyzing(true);
        setAnalysisNote('');
        setAnalysis(undefined);
        try {
            // Include nearby candidates across categories; the database still enforces category and proximity.
            const nearby = point ? items.filter(i => distance(i.position, point) <= 150 && Date.now() - i.observedAt <= 86400000).slice(0, 50) : [];
            const response = await fetch('/api/intelligence', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: description.trim(), candidates: nearby.map(i => ({ id: i.id, description: i.description })) }),
            });
            if (!response.ok) throw new Error('ML service unavailable');
            const result = await response.json();
            if (categories.includes(result.category)) { setCategory(result.category); setMatch(''); }
            setAnalysis(result);
            setAnalysisNote(`${result.method} · suggestion only. Review the category and select any related incident.`);
        } catch {
            setCategory(suggestCategory(description));
            setMatch('');
            setAnalysisNote('ML service unavailable. Rule-based category suggestion used.');
        } finally { setAnalyzing(false); }
    }
    const rankedMatches = [...matches].sort((a, b) => (analysis?.matches.find(x => x.id === b.id)?.score ?? 0) - (analysis?.matches.find(x => x.id === a.id)?.score ?? 0));
    function submit(e: FormEvent) {
        e.preventDefault();
        if (!point) {
            setError('Select the hazard location on the map.');
            return;
        }
        if (description.trim().length < 8 || !area.trim()) {
            setError('Enter an area and a description of at least eight characters.');
            return;
        }
        onSave({ id: newId(), category, description: description.trim(), area: area.trim(), severity, position: point, reports: 1, confirmed: false, observedAt: Date.now(), image }, matches.some(i => i.id === match) ? match : undefined);
    }
    return <form className="report-grid" onSubmit={submit}>
      <section className="panel form-panel">
        <h2>Tell us what happened</h2>
        <label>Description
          <textarea required minLength={8} maxLength={500} value={description} disabled={analyzing} onChange={e => { setDescription(e.target.value); setAnalysis(undefined); setAnalysisNote(''); setMatch(''); }} placeholder="What did you see?"/>
        </label>
        <button className="text-button" type="button" disabled={analyzing} onClick={() => void analyze()}>{analyzing ? "Analyzing…" : "Analyze description"}</button>
        {analysisNote && <p className="muted" role="status">{analysisNote}</p>}
        <label>Category
          <select value={category} onChange={e => { setCategory(e.target.value as Category); setMatch(''); }}>
            {categories.map(c => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Severity
          <select value={severity} onChange={e => setSeverity(e.target.value as Severity)}>
            {['Low', 'Medium', 'High'].map(s => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label>Area / landmark
          <input required maxLength={100} value={area} onChange={e => setArea(e.target.value)} placeholder="e.g. Manish Nagar"/>
        </label>
        <label>Public photo (optional, max 500 KB; avoid faces and personal details)
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => { const f = e.target.files?.[0]; setImage(undefined); if (!f)
        return; if (f.size > 500000 || !['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
        setError('Choose a JPEG, PNG or WebP under 500 KB.');
        e.target.value = '';
        return;
    } const reader = new FileReader(); reader.onload = () => { setImage(String(reader.result)); setError(''); }; reader.readAsDataURL(f); }}/>
        </label>
        {image && <img className="photo" src={image} alt="Selected hazard"/>}
        {matches.length > 0 && <label>Possible existing incident
          <select value={match} onChange={e => setMatch(e.target.value)}>
            <option value="">Create separate incident</option>
            {rankedMatches.map(i => { const score = analysis?.matches.find(x => x.id === i.id)?.score; return <option key={i.id} value={i.id}>{i.area} — {i.description}{score !== undefined ? ` · similarity ${score.toFixed(2)}` : ""}</option>; })}
          </select>
        </label>}
        {error && <p role="alert" className="error">{error}</p>}
        <button className="primary" type="submit" disabled={busy || analyzing}>{busy ? "Saving…" : "Submit report"}</button>
      </section>
      <section className="panel map-panel">
        <div className="panel-head">
          <h2>Pin the location</h2>
          <small>
            {point ? point.map(n => n.toFixed(5)).join(', ') : 'Click the map'}
          </small>
        </div>
        <HazardMap items={[]} point={point} onPick={p => { setPoint(p); setMatch(''); setAnalysis(undefined); setAnalysisNote(''); }}/>
        <button className="text-button" type="button" onClick={() => { if (!window.isSecureContext || !navigator.geolocation) {
        setError('GPS needs HTTPS or localhost. Select a point manually on the map.');
        return;
    } navigator.geolocation.getCurrentPosition(p => { setPoint([p.coords.latitude, p.coords.longitude]); setMatch(''); setAnalysis(undefined); setAnalysisNote(''); setError(''); }, () => setError('Location denied or unavailable. Select a point manually.')); }}>Use my location</button>
      </section>
    </form>;
}
