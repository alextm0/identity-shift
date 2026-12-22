"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { exportUserDataAction } from "@/actions/export";
import { DotLoader } from "@/components/motion/dot-loader";
import { Download } from "lucide-react";
import { toast } from "sonner";

export function ExportDataButton() {
    const [isExporting, setIsExporting] = useState(false);

    async function handleExport() {
        setIsExporting(true);
        try {
            const data = await exportUserDataAction();

            // Create a blob and download
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `identity-shifter-export-${new Date().toISOString().split('T')[0]}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            toast.success("Data exported successfully");
        } catch (error) {
            console.error("Export error:", error);
            toast.error(error instanceof Error ? error.message : "Failed to export data");
        } finally {
            setIsExporting(false);
        }
    }

    return (
        <Button variant="outline" onClick={handleExport} disabled={isExporting} aria-busy={isExporting}>
            {isExporting
                ? <DotLoader label="Working" />
                : <Download className="size-4" strokeWidth={1.75} aria-hidden />}
            Backup (JSON)
        </Button>
    );
}
