export const categories = ['Waterlogging', 'Road accident', 'Road damage', 'Road blockage', 'Fallen tree', 'Fire', 'Electrical hazard', 'Infrastructure', 'Other'] as const;
export type Category = typeof categories[number];
export type Severity = 'Low' | 'Medium' | 'High';
export type Point = [
    number,
    number
];
export type Incident = {
    id: string;
    category: Category;
    description: string;
    area: string;
    position: Point;
    severity: Severity;
    reports: number;
    confirmed: boolean;
    confirmations?: number;
    observedAt: number;
    image?: string;
};
export const center: Point = [21.1458, 79.0882];
export const palette: Record<Category, string> = {
    Waterlogging: '#237ed1', 'Road accident': '#e04c51', 'Road damage': '#b9781d',
    'Road blockage': '#e0783c', 'Fallen tree': '#288866', Fire: '#c43d45',
    'Electrical hazard': '#a47917', Infrastructure: '#7867aa', Other: '#64748b',
};
export function demoIncidents(): Incident[] {
    const now = Date.now();
    return [
        { id: 'demo-1', category: 'Waterlogging', description: 'Standing water reported near the residential junction.', area: 'Manish Nagar', position: [21.085, 79.071], severity: 'High', reports: 5, confirmed: false, observedAt: now - 1200000 },
        { id: 'demo-2', category: 'Road accident', description: 'A collision reported near the market road.', area: 'Sitabuldi', position: [21.145, 79.083], severity: 'High', reports: 3, confirmed: false, observedAt: now - 2400000 },
        { id: 'demo-3', category: 'Road damage', description: 'Deep pothole on the main road.', area: 'Dharampeth', position: [21.136, 79.066], severity: 'Medium', reports: 2, confirmed: false, observedAt: now - 3600000 },
        { id: 'demo-4', category: 'Fallen tree', description: 'Branches partly obstruct a residential lane.', area: 'Civil Lines', position: [21.153, 79.077], severity: 'Medium', reports: 1, confirmed: false, observedAt: now - 5400000 },
    ];
}
export function distance(a: Point, b: Point): number {
    const rad = Math.PI / 180;
    const h = Math.sin((b[0] - a[0]) * rad / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin((b[1] - a[1]) * rad / 2) ** 2;
    return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export function suggestCategory(text: string): Category {
    const rules: [
        RegExp,
        Category
    ][] = [[/flood|waterlog|standing water/i, 'Waterlogging'], [/accident|collision|crash/i, 'Road accident'], [/pothole|damaged road/i, 'Road damage'], [/fallen tree|branch/i, 'Fallen tree'], [/blocked|obstruction/i, 'Road blockage'], [/fire|smoke/i, 'Fire'], [/wire|electric/i, 'Electrical hazard']];
    return rules.find(([pattern]) => pattern.test(text))?.[1] ?? 'Other';
}
export function candidates(items: Incident[], category: Category, point: Point) {
    return items.filter(i => i.category === category && distance(i.position, point) <= 150 && Date.now() - i.observedAt <= 86400000);
}
export function hotspots(items: Incident[]) {
    return items.filter(i => items.filter(j => distance(i.position, j.position) <= 500).length >= 3);
}
/** Extractive, database-grounded briefing; no external LLM or invented conditions. */
export function briefing(items: Incident[], now = Date.now()) {
    if (!items.length) return 'No matching reports are available. This does not establish that the area is safe.';
    const recent = items.filter(i => now - i.observedAt <= 86400000);
    const high = recent.filter(i => i.severity === 'High');
    const ranked = [...recent].sort((a, b) => Number(b.severity === 'High') - Number(a.severity === 'High') || b.reports - a.reports || b.observedAt - a.observedAt);
    const areas = [...new Set(ranked.map(i => i.area))];
    const highlights = ranked.slice(0, 3).map(i => `${i.category.toLowerCase()} in ${i.area} (${i.reports} supporting ${i.reports === 1 ? 'report' : 'reports'})`);
    return `${items.length} distinct reported ${items.length === 1 ? 'incident' : 'incidents'} in this view. ${recent.length} updated within 24 hours${recent.length ? ` across ${areas.length} ${areas.length === 1 ? 'area' : 'areas'}, including ${high.length} high-severity` : ''}. ${highlights.length ? `Key recent reports: ${highlights.join('; ')}. ` : ''}${items.length > recent.length ? `${items.length - recent.length} older reports may be stale. ` : ''}Community reports are not official warnings; check conditions before travelling.`;
}
