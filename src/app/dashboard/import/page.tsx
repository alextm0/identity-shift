import type { Metadata } from "next";
import { ImportCard } from "@/components/import/import-card";
import { Page, PageHeader } from "@/components/layout/page";
import { BackLink } from "@/components/ui/back-link";
import { getImports } from "@/queries/imports";

export const metadata: Metadata = { title: "Import" };

export default async function ImportPage() {
  const { dayStartsAt, saved } = await getImports();
  return (
    <Page>
      <div>
        <BackLink href="/account/settings" label="Settings" className="mb-4" />
        <PageHeader title="Import" description="You see what is in the file before anything is saved." />
      </div>
      <ImportCard source="how-we-feel" dayStartsAt={dayStartsAt} saved={saved["how-we-feel"]} />
      <ImportCard source="grit" dayStartsAt={dayStartsAt} saved={saved.grit} />
    </Page>
  );
}
