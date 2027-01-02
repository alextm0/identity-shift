import { createHash } from 'node:crypto';

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * Deterministic, privacy-safe Support ID derived from the user ID.
 * Uses the first 40 bits of SHA-256 encoded in Crockford Base32 (IS-XXXX-XXXX).
 */
export function supportIdFor(userId: string): string {
    const hash = createHash('sha256').update(userId).digest();
    // Read first 5 bytes (40 bits) into a BigInt and encode 8 base32 chars.
    let value = BigInt(0);
    for (let i = 0; i < 5; i++) {
        value = (value << BigInt(8)) | BigInt(hash[i]);
    }
    let chars = '';
    for (let i = 0; i < 8; i++) {
        chars = CROCKFORD[Number(value & BigInt(0x1f))] + chars;
        value >>= BigInt(5);
    }
    return `IS-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
}

