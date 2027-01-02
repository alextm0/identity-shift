// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const { remove, revalidateTag, cleared } = vi.hoisted(() => ({ remove: vi.fn(), revalidateTag: vi.fn(), cleared: [] as [string, object][] }));

vi.mock("@/data-access/account", () => ({ deleteAccountData: remove }));
vi.mock("next/cache", () => ({ revalidateTag, revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    getAll: () => [{ name: "__Secure-neon-auth.session_token" }, { name: "neon-auth.session_data" }, { name: "tz" }],
    set: (name: string, _value: string, options: object) => cleared.push([name, options]),
  }),
}));
vi.mock("@/lib/auth/server", () => ({
  getRequiredSession: async () => ({ id: "s1", user: { id: "user-1", email: "Ana@Example.com", name: "Ana" } }),
}));
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: {} }));

import { deleteAccountAction } from "@/app/account/actions";

describe("deleteAccountAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cleared.length = 0;
  });

  it("deletes nothing when the email typed is not the account's", async () => {
    const result = await deleteAccountAction("someone@else.com");

    expect(result.success).toBe(false);
    expect(remove).not.toHaveBeenCalled();
  });

  it("takes the email in any case and with spaces around it", async () => {
    const result = await deleteAccountAction("  ana@example.com ");

    expect(result.success).toBe(true);
    expect(remove).toHaveBeenCalledWith("user-1", "Ana@Example.com");
  });

  it("signs the browser out and keeps nothing of theirs cached", async () => {
    await deleteAccountAction("ana@example.com");

    expect(cleared.map(([name]) => name)).toEqual(["__Secure-neon-auth.session_token", "neon-auth.session_data"]);
    expect(revalidateTag).toHaveBeenCalledWith("daily-logs", { expire: 0 });
  });

  // Neon Auth sets its secure cookies as partitioned, and a browser keeps one unless it is cleared as partitioned
  it("clears a secure cookie the way it was set", async () => {
    await deleteAccountAction("ana@example.com");

    expect(cleared[0][1]).toMatchObject({ maxAge: 0, secure: true, sameSite: "none", partitioned: true });
  });
});
