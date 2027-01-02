import { sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        await db.execute(sql`SELECT 1`);
        return NextResponse.json(
            { ok: true, db: 'up' },
            { status: 200, headers: { 'Cache-Control': 'no-store' } }
        );
    } catch {
        return NextResponse.json(
            { ok: false, db: 'down' },
            { status: 503, headers: { 'Cache-Control': 'no-store' } }
        );
    }
}

