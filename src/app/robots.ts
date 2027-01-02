import type { MetadataRoute } from 'next';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
    // Always allow crawling `/` so Slack, Discord, iMessage, and other social
    // link-preview unfurlers can fetch metadata and OG images. Search engine
    // de-indexing when ALLOW_SEARCH_INDEXING is false is enforced via
    // `<meta name="robots" content="noindex, nofollow">` in src/app/layout.tsx.
    return {
        rules: {
            userAgent: '*',
            allow: '/',
            disallow: ['/dashboard', '/account', '/review', '/api'],
        },
    };
}

