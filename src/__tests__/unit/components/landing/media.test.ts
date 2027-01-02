// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const FOLDER = "src/components/landing";
const paths = readdirSync(FOLDER).flatMap((file) => readFileSync(`${FOLDER}/${file}`, "utf8").match(/\/(videos|images)\/[\w./-]+/g) ?? []);

describe("the front page's pictures and film", () => {
  // A file that was never committed is a hole in the first page a newcomer sees
  it("are all in public/", () => {
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.filter((path) => !existsSync(`public${path}`))).toEqual([]);
  });
});
