import { distance, type Incident, type Point } from './hazards';

export type Hotspot = { center: Point; radius: number; count: number };

/** DBSCAN: 500 m neighbourhood, at least three distinct incident records. */
export function clusterHotspots(items: Incident[], epsilon = 500, minPoints = 3): Hotspot[] {
    const visited = new Set<number>();
    const assigned = new Set<number>();
    const neighbors = (index: number) => items.flatMap((item, j) =>
        distance(items[index].position, item.position) <= epsilon ? [j] : []);
    const groups: Hotspot[] = [];
    for (let i = 0; i < items.length; i++) {
        if (visited.has(i)) continue;
        visited.add(i);
        const queue = neighbors(i);
        if (queue.length < minPoints) continue;
        const queued = new Set(queue);
        const members: Incident[] = [];
        for (let k = 0; k < queue.length; k++) {
            const j = queue[k];
            if (!visited.has(j)) {
                visited.add(j);
                const adjacent = neighbors(j);
                if (adjacent.length >= minPoints) {
                    for (const n of adjacent) if (!queued.has(n)) { queued.add(n); queue.push(n); }
                }
            }
            if (!assigned.has(j)) { assigned.add(j); members.push(items[j]); }
        }
        const center: Point = [
            members.reduce((sum, x) => sum + x.position[0], 0) / members.length,
            members.reduce((sum, x) => sum + x.position[1], 0) / members.length,
        ];
        groups.push({ center, radius: Math.max(100, ...members.map(x => distance(center, x.position))) + 50, count: members.length });
    }
    return groups;
}
