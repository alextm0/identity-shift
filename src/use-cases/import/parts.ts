import { IMPORT_ROWS } from "@/lib/validators/import";

/** Next.js refuses a request over 1 MB. This leaves room for what it adds around the rows. */
const MOST_BYTES = 600_000;

/** The rows cut into requests: not too many in one, and not too long when somebody writes a lot. */
export function inParts<Row>(rows: Row[], mostBytes = MOST_BYTES): Row[][] {
  const bytes = new TextEncoder();
  const parts: Row[][] = [];
  let size = 0;
  for (const row of rows) {
    const length = bytes.encode(JSON.stringify(row)).length;
    const part = parts.at(-1);
    if (!part || part.length === IMPORT_ROWS || size + length > mostBytes) {
      parts.push([row]);
      size = length;
    } else {
      part.push(row);
      size += length;
    }
  }
  return parts;
}
