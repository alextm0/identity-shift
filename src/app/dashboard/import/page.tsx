import type { Metadata } from "next";
import { ImportCard } from "@/components/import/import-card";
import { Page, PageHeader } from "@/components/layout/page";
import { getImports } from "@/queries/imports";

export const metadata: Metadata = { title: "Bring in" };

export default async function ImportPage() {
  const { dayStartsAt, saved } = await getImports();
  return (
    <Page>
      <PageHeader
        title="Bring in"
        description="Pick a file you exported from another app. You see what is in it before anything is saved."
      />
      <ImportCard source="how-we-feel" dayStartsAt={dayStartsAt} saved={saved["how-we-feel"]} />
      <ImportCard source="grit" dayStartsAt={dayStartsAt} saved={saved.grit} />
    </Page>
  );
}
