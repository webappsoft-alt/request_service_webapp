"use client";

import { useState } from "react";
import { DeleteConfirmDialog } from "@/components/portal/delete-confirm-dialog";

type RemoveRequest = {
  title: string;
  description: string;
  confirmLabel?: string;
  action: () => Promise<unknown> | unknown;
};

/**
 * The project's confirmation modal (DeleteConfirmDialog) for "Remove …" actions, in place of the
 * browser's window.confirm. `ask` opens it; the dialog stays open with a spinner while `action`
 * runs, then closes. Render `dialog` once inside the component.
 */
export function useConfirmRemove() {
  const [request, setRequest] = useState<RemoveRequest | null>(null);
  const [busy, setBusy] = useState(false);

  const dialog = (
    <DeleteConfirmDialog
      open={request !== null}
      onOpenChange={(open) => {
        if (!open) setRequest(null);
      }}
      title={request?.title || "Remove"}
      description={request?.description || ""}
      confirmLabel={request?.confirmLabel || "Remove"}
      loadingLabel="Removing…"
      loading={busy}
      onConfirm={async () => {
        if (!request) return;
        setBusy(true);
        try {
          await request.action();
        } finally {
          setBusy(false);
          setRequest(null);
        }
      }}
    />
  );

  return { ask: setRequest, dialog };
}
