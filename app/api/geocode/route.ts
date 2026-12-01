import { NextResponse } from 'next/server';

export async function GET(request: Request) {
    const key = process.env.ORS_API_KEY?.trim();
    if (!key) return NextResponse.json({ error: 'Routing key missing; select a point on the map.' }, { status: 503 });
    const query = new URL(request.url).searchParams.get('q')?.trim() ?? '';
    if (query.length < 3 || query.length > 120) return NextResponse.json({ error: 'Enter a place name (3–120 characters).' }, { status: 400 });
    const url = new URL('https://api.heigit.org/pelias/v1/search');
    url.searchParams.set('text', `${query}, Nagpur, India`);
    url.searchParams.set('boundary.country', 'IND');
    url.searchParams.set('focus.point.lat', '21.1458');
    url.searchParams.set('focus.point.lon', '79.0882');
    url.searchParams.set('size', '5');
    try {
        const response = await fetch(url, { headers: { Authorization: key }, cache: 'no-store', signal: AbortSignal.timeout(12000) });
        if (!response.ok) return NextResponse.json({ error: `Location search unavailable (HTTP ${response.status}). Select a point on the map.` }, { status: 502 });
        const data = await response.json();
        const places = (data.features ?? []).flatMap((f: { geometry?: { coordinates?: number[] }; properties?: { label?: string } }) => {
            const p = f.geometry?.coordinates;
            return p && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]) && f.properties?.label
                ? [{ label: f.properties.label, point: [p[1], p[0]] }] : [];
        });
        return NextResponse.json({ places });
    } catch {
        return NextResponse.json({ error: 'Location search failed. Select a point on the map.' }, { status: 502 });
    }
}
