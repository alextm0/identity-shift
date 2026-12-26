"use client";

import { useState } from "react";
import { toast } from "sonner";
import { exportUserDataAction } from "@/actions/export";

/** Everything the person wrote, as one JSON file. */
export function useBackup() {
    const [busy, setBusy] = useState(false);

    async function download() {
        setBusy(true);
        try {
            const data = await exportUserDataAction();
            const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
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
            setBusy(false);
        }
    }

    return { busy, download };
}
