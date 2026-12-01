import { NextResponse } from 'next/server';

const ORS_ENDPOINT = 'https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson';
type Coordinates = [number, number];
interface RouteFeature {
    geometry: { coordinates: number[][] };
    properties: { summary: { distance: number; duration: number } };
}
function isValidCoordinate(value: unknown): value is Coordinates {
    return Array.isArray(value) && value.length === 2 &&
        value.every(n => typeof n === 'number' && Number.isFinite(n)) &&
        Math.abs(value[0]) <= 90 && Math.abs(value[1]) <= 180;
}
async function fetchRoutes(key: string, start: Coordinates, end: Coordinates, alternatives: boolean) {
    return fetch(ORS_ENDPOINT, {
        method: 'POST',
        headers: { Authorization: key, 'Content-Type': 'application/json', Accept: 'application/geo+json, application/json' },
        body: JSON.stringify({
            coordinates: [[start[1], start[0]], [end[1], end[0]]],
            ...(alternatives ? { alternative_routes: { target_count: 2, share_factor: 0.6, weight_factor: 1.4 } } : {}),
        }),
        signal: AbortSignal.timeout(20000),
        cache: 'no-store',
    });
}
export async function POST(request: Request) {
    const key = process.env.ORS_API_KEY?.trim();
    if (!key) return NextResponse.json({ error: 'Set ORS_API_KEY in .env.local to enable road routing.' }, { status: 503 });
    let body: { start?: unknown; end?: unknown };
    try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }); }
    const { start, end } = body ?? {};
    if (!isValidCoordinate(start) || !isValidCoordinate(end)) return NextResponse.json({ error: 'Invalid start or destination coordinates.' }, { status: 400 });
    if (start[0] === end[0] && start[1] === end[1]) return NextResponse.json({ error: 'Starting point and destination must be different.' }, { status: 400 });
    try {
        let response = await fetchRoutes(key, start, end, true);
        if (response.status === 400) response = await fetchRoutes(key, start, end, false);
        if (!response.ok) {
            const messages: Record<number, string> = {
                401: 'Routing API access denied. Check your API key.',
                403: 'Routing API access denied. Check your API key.',
                404: 'No route found between the selected points.',
                410: 'The routing API endpoint is no longer available.',
                429: 'Routing API limit reached. Try again later.',
            };
            return NextResponse.json({ error: messages[response.status] ?? `Routing provider returned HTTP ${response.status}. Try selecting different points.` }, { status: 502 });
        }
        const data = await response.json();
        if (!Array.isArray(data.features) || !data.features.length) return NextResponse.json({ error: 'No available routes were returned.' }, { status: 404 });
        const routes = data.features.map((f: RouteFeature) => ({
            points: f.geometry.coordinates.map(p => [p[1], p[0]]),
            distance: f.properties.summary.distance,
            duration: f.properties.summary.duration,
        }));
        return NextResponse.json({ routes });
    } catch (error) {
        if (error instanceof Error && error.name === 'TimeoutError') return NextResponse.json({ error: 'Routing request timed out. Please try again.' }, { status: 504 });
        return NextResponse.json({ error: 'Route request failed. Please try again.' }, { status: 502 });
    }
}
