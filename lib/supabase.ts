import { createClient } from '@supabase/supabase-js';
import type { Incident } from './hazards';
import { newId } from './ids';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const supabase = url && key ? createClient(url, key) : null;

export async function loadIncidents(): Promise<Incident[]> {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.rpc('list_hazards');
    if (error) throw error;
    return (data ?? []).map((row: {
        id: string; category: Incident['category']; description: string; area: string;
        severity: Incident['severity']; latitude: number; longitude: number;
        report_count: number; confirmation_count: number; confirmed: boolean;
        observed_at: string; image_path: string | null;
    }) => ({
        id: row.id, category: row.category, description: row.description, area: row.area,
        severity: row.severity, position: [row.latitude, row.longitude],
        reports: Number(row.report_count), confirmations: Number(row.confirmation_count),
        confirmed: row.confirmed, observedAt: Date.parse(row.observed_at),
        image: row.image_path ? supabase!.storage.from('hazard-photos').getPublicUrl(row.image_path).data.publicUrl : undefined,
    }));
}

export async function submitIncident(incident: Incident, userId: string, existing?: string): Promise<string> {
    if (!supabase) throw new Error('Supabase is not configured.');
    let path: string | null = null;
    if (incident.image) {
        const blob = await (await fetch(incident.image)).blob();
        const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
        path = `${userId}/${newId()}.${ext}`;
        const { error } = await supabase.storage.from('hazard-photos').upload(path, blob, { contentType: blob.type });
        if (error) throw error;
    }
    const { data, error } = await supabase.rpc('submit_hazard', {
        p_category: incident.category, p_description: incident.description, p_area: incident.area,
        p_severity: incident.severity, p_lat: incident.position[0], p_lng: incident.position[1],
        p_existing: existing ?? null, p_image_path: path,
    });
    if (error) throw error;
    return data as string;
}
