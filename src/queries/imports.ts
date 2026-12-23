import { getImportSummary } from "@/data-access/imports";
import { getSettings } from "@/data-access/settings";
import { getRequiredSession } from "@/lib/auth/server";

/** What each app has brought in so far. */
export async function getImports() {
  const { user } = await getRequiredSession();
  const [{ dayStartsAt }, saved] = await Promise.all([getSettings(user.id), getImportSummary(user.id)]);
  return { dayStartsAt, saved };
}
