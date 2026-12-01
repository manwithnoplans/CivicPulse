'use client';
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { center, type Incident, type Point } from '../lib/hazards';
import { clusterHotspots } from '../lib/clustering';
type Props = {
    items: Incident[];
    onSelect?: (id: string) => void;
    onPick?: (point: Point) => void;
    point?: Point;
    startPoint?: Point;
    route?: Point[];
    selectedId?: string;
    alternatives?: Point[][];
};
export default function HazardMap({ items, onSelect, onPick, point, startPoint, route, selectedId, alternatives }: Props) {
    const element = useRef<HTMLDivElement>(null);
    const map = useRef<L.Map | null>(null);
    const layer = useRef<L.LayerGroup | null>(null);
    useEffect(() => {
        if (!element.current)
            return;
        const instance = L.map(element.current, { zoomControl: false }).setView(center, 12);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 19 }).addTo(instance);
        L.control.zoom({ position: 'bottomright' }).addTo(instance);
        layer.current = L.layerGroup().addTo(instance);
        map.current = instance;
        const observer = new ResizeObserver(() => instance.invalidateSize());
        observer.observe(element.current);
        return () => { observer.disconnect(); instance.remove(); map.current = null; layer.current = null; };
    }, []);
    useEffect(() => {
        const instance = map.current;
        if (!instance || !onPick)
            return;
        const handler = (e: L.LeafletMouseEvent) => onPick([e.latlng.lat, e.latlng.lng]);
        instance.on('click', handler);
        return () => { instance.off('click', handler); };
    }, [onPick]);
    useEffect(() => {
        const group = layer.current;
        if (!group)
            return;
        group.clearLayers();
        clusterHotspots(items).forEach(zone => L.circle(zone.center, { radius: zone.radius, color: '#e0783c', weight: 1, fillOpacity: .12 }).bindTooltip(`${zone.count} distinct reported incidents`).addTo(group));
        items.forEach(i => {
            const color = i.severity === 'High' ? '#ed4d5d' : i.severity === 'Medium' ? '#e99b25' : '#38a4d7';
            if (i.id === selectedId)
                L.circleMarker(i.position, { radius: 18, color, weight: 1, fillColor: color, fillOpacity: .16, interactive: false }).addTo(group);
            const marker = L.circleMarker(i.position, { radius: i.id === selectedId ? 10 : 7, color, weight: 3, fillColor: '#172033', fillOpacity: 1 }).addTo(group);
            const label = document.createElement('span');
            label.textContent = `${i.category} · ${i.area}`;
            marker.bindTooltip(label, { direction: "top", className: "hazard-tooltip" });
            marker.on('click', () => onSelect?.(i.id));
        });
        if (startPoint && point && (startPoint[0] !== point[0] || startPoint[1] !== point[1]))
            L.circleMarker(startPoint, { radius: 9, color: '#fff', weight: 3, fillColor: '#176d58', fillOpacity: 1 }).bindTooltip('Start').addTo(group);
        if (point)
            L.circleMarker(point, { radius: 10, color: '#fff', weight: 3, fillColor: '#152d27', fillOpacity: 1 }).addTo(group);
        alternatives?.forEach(points => { if (points.length > 1)
            L.polyline(points, { color: '#7590b0', weight: 4, opacity: .7, dashArray: '8 7' }).addTo(group); });
        if (route && route.length > 1) {
            const line = L.polyline(route, { color: '#10b981', weight: 5 }).addTo(group);
            map.current?.fitBounds(line.getBounds(), { padding: [30, 30] });
        }
    }, [items, onSelect, point, startPoint, route, selectedId, alternatives]);
    return <div className="map-canvas" ref={element} aria-label="Interactive map of Nagpur"/>;
}
