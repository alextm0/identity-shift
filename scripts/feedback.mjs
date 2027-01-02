#!/usr/bin/env node
import { writeFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });
dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
    console.error('Missing DATABASE_URL in .env.local or .env');
    process.exit(1);
}

const args = process.argv.slice(2);
function getFlag(name) {
    const idx = args.indexOf(name);
    return idx >= 0 ? args[idx + 1] : undefined;
}

const status = getFlag('--status');
const id = getFlag('--id');
const saveScreenshot = getFlag('--save-screenshot');
const limitRaw = Number(getFlag('--limit') ?? '20');
const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : 20;

const sql = neon(DATABASE_URL);

async function main() {
    if (id) {
        const rows = await sql`
            SELECT f.id, f."supportId", f.kind, f.status, f.message, f."pagePath",
                   f.context, f.screenshot, f."createdAt", u.name AS "userName", u.email AS "userEmail"
            FROM feedback f
            LEFT JOIN users u ON u.id = f."userId"
            WHERE f.id = ${id}
            LIMIT 1
        `;
        const row = rows[0];
        if (!row) {
            console.error(`No feedback found with id: ${id}`);
            process.exit(1);
        }

        console.log(`${row.id} [${row.kind}] (${row.status}) ${row.supportId}`);
        console.log(`From: ${row.userName ?? 'Unknown'} <${row.userEmail ?? 'unknown'}>`);
        console.log(`Date: ${new Date(row.createdAt).toISOString()}`);
        if (row.pagePath) console.log(`Page: ${row.pagePath}`);
        console.log('\n' + row.message + '\n');
        if (row.context) {
            console.log('Context:');
            console.log(JSON.stringify(row.context, null, 2));
        }

        if (row.screenshot) {
            console.log(`\nScreenshot attached (${row.screenshot.length} chars)`);
            if (saveScreenshot) {
                const match = row.screenshot.match(/^data:image\/(\w+);base64,(.+)$/);
                if (!match) {
                    console.error('Screenshot data URL could not be decoded.');
                    process.exit(1);
                }
                const buf = Buffer.from(match[2], 'base64');
                writeFileSync(saveScreenshot, buf);
                console.log(`Saved screenshot to ${saveScreenshot} (${buf.length} bytes)`);
            }
        }
        return;
    }

    const validStatuses = new Set(['new', 'reviewed', 'resolved']);
    if (status && !validStatuses.has(status)) {
        console.error('Invalid --status. Use: new | reviewed | resolved');
        process.exit(1);
    }

    const rows = status
        ? await sql`
            SELECT f.id, f."supportId", f.kind, f.status, f.message, f."pagePath",
                   (f.screenshot IS NOT NULL) AS "hasScreenshot", f."createdAt"
            FROM feedback f
            WHERE f.status = ${status}
            ORDER BY f."createdAt" DESC
            LIMIT ${limit}
        `
        : await sql`
            SELECT f.id, f."supportId", f.kind, f.status, f.message, f."pagePath",
                   (f.screenshot IS NOT NULL) AS "hasScreenshot", f."createdAt"
            FROM feedback f
            ORDER BY f."createdAt" DESC
            LIMIT ${limit}
        `;

    if (rows.length === 0) {
        console.log('No feedback found.');
        return;
    }

    for (const row of rows) {
        const preview = String(row.message).replace(/\s+/g, ' ').slice(0, 90);
        const shot = row.hasScreenshot ? ' [screenshot]' : '';
        console.log(
            `${new Date(row.createdAt).toISOString().slice(0, 16)}  ${row.status.padEnd(8)}  ${row.kind.padEnd(5)}  ${row.supportId}  ${row.id}${shot}`
        );
        console.log(`  ${preview}`);
    }
}

main().catch((err) => {
    console.error('Failed to query feedback:', err?.message ?? err);
    process.exit(1);
});

