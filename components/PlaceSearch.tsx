'use client';
import { useState } from 'react';
import type { Point } from '../lib/hazards';

type Place = { label: string; point: Point };
export default function PlaceSearch({ label, point, onPick, disabled }: { label: string; point?: Point; onPick: (point: Point) => void; disabled?: boolean }) {
    const [query, setQuery] = useState('');
    const [places, setPlaces] = useState<Place[]>([]);
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    async function search() {
        setBusy(true); setMessage(''); setPlaces([]);
        try {
            const response = await fetch(`/api/geocode?q=${encodeURIComponent(query.trim())}`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error);
            setPlaces(data.places);
            if (!data.places.length) setMessage('No results. Try another name or use the map.');
        } catch (e) { setMessage(e instanceof Error ? e.message : 'Search failed.'); }
        finally { setBusy(false); }
    }
    return <div className="place-search">
        <label>{label}<input value={query} disabled={disabled || busy} placeholder="Search a place in Nagpur" onChange={e => { setQuery(e.target.value); setPlaces([]); }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (!busy && !disabled && query.trim().length >= 3) void search(); } }}/></label>
        <button className="secondary" disabled={disabled || busy || query.trim().length < 3} onClick={() => void search()}>{busy ? 'Searching…' : 'Search'}</button>
        {places.map((place, i) => <button className="place-result" key={i} disabled={disabled} onClick={() => { onPick(place.point); setQuery(place.label); setPlaces([]); }}>{place.label}</button>)}
        {message && <small role="status">{message}</small>}
        <small>{point ? `Selected pin: ${point.map(n => n.toFixed(5)).join(', ')}` : 'Or select a point on the map'}</small>
    </div>;
}
