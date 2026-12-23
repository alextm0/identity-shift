import { inspect } from "node:util";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withDatabaseErrorHandling } from "@/lib/data-access/base";
import { DatabaseError } from "@/lib/errors";

const SECRET = "what I wrote about someone, with the word timeout in it";

/** As the query builder throws it: the message quotes the query and every value. */
function failedQuery(code: string, message: string) {
  const error = new Error(`Failed query: insert into "feeling" ("note") values ($1)\nparams: ${SECRET}`, {
    cause: Object.assign(new Error(message), { code, detail: `Key (note)=(${SECRET}) already exists.` }),
  });
  return error;
}

describe("a failed save keeps what was written out of the logs", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("keeps only the kind of failure", async () => {
    const logged: unknown[] = [];
    for (const way of ["warn", "error", "log"] as const) {
      vi.spyOn(console, way).mockImplementation((...args) => void logged.push(...args));
    }
    const run = vi.fn().mockRejectedValue(failedQuery("23505", "duplicate key value violates a unique constraint"));

    const thrown = await withDatabaseErrorHandling(run, "Failed to save").catch((error: unknown) => error);

    expect(thrown).toBeInstanceOf(DatabaseError);
    expect((thrown as DatabaseError).originalError?.code).toBe("23505");
    expect(inspect([thrown, logged], { depth: 10 })).not.toContain("what I wrote");
    // The word "timeout" in a note is not a timeout
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("still tries again when the connection was the problem", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const run = vi.fn().mockRejectedValueOnce(failedQuery("08006", "connection terminated")).mockResolvedValue("saved");

    await expect(withDatabaseErrorHandling(run, "Failed to save")).resolves.toBe("saved");
    expect(run).toHaveBeenCalledTimes(2);
  });
});
