// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { getTableColumns, getTableName, is } from "drizzle-orm";
import { PgDialect, PgTable, getTableConfig } from "drizzle-orm/pg-core";

const { deleted, where } = vi.hoisted(() => {
  const deleted: unknown[] = [];
  const where: unknown[] = [];
  return { deleted, where };
});

vi.mock("@/lib/db", () => {
  const tx = {
    delete: (table: unknown) => ({ where: async (condition: unknown) => { deleted.push(table); where.push(condition); } }),
  };
  return { db: { transaction: async (run: (t: typeof tx) => Promise<void>) => run(tx) } };
});

import * as schema from "@/lib/db/schema";
import { deleteAccountData } from "@/data-access/account";

const tables = (Object.values(schema) as unknown[]).filter((value): value is PgTable => is(value, PgTable));

describe("deleteAccountData", () => {
  it("empties every table that holds rows of a person, so a new table cannot be forgotten", async () => {
    await deleteAccountData("user-1", "a@example.com");

    const names = deleted.map((table) => getTableName(table as PgTable));
    const personal = tables
      .filter((table) => !getTableConfig(table).schema && "userId" in getTableColumns(table))
      .map(getTableName);

    expect(names).toEqual(expect.arrayContaining([...personal, "users", "rateLimit", "user", "verification"]));
  });

  it("removes the sign-in account last, after everything that points to it", () => {
    const names = deleted.map((table) => getTableName(table as PgTable));
    expect(names.at(-1)).toBe("user");
    expect(names.indexOf("users")).toBe(names.length - 2);
  });

  it("limits every delete to this person", () => {
    for (const condition of where) {
      const { params } = new PgDialect().sqlToQuery(condition as never);
      expect(params.some((p) => p === "user-1" || p === "%:user-1" || p === "a@example.com")).toBe(true);
    }
  });
});
