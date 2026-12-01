import { NextResponse } from 'next/server';

export async function POST(request: Request) {
    try {
        const body = await request.json();
        if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 500 ||
            !Array.isArray(body.candidates) || body.candidates.length > 50 ||
            body.candidates.some((item: { id?: unknown; description?: unknown } | null) =>
                !item || typeof item.id !== 'string' || item.id.length > 100 ||
                typeof item.description !== 'string' || item.description.length > 500)) {
            return NextResponse.json({ error: 'Invalid analysis input.' }, { status: 400 });
        }
        const endpoint = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000';
        const response = await fetch(`${endpoint.replace(/\/$/, '')}/analyze`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(20000),
            cache: 'no-store',
        });
        if (!response.ok) throw new Error('Inference failed');
        return NextResponse.json(await response.json());
    } catch {
        return NextResponse.json({ error: 'Local ML service unavailable.' }, { status: 503 });
    }
}
