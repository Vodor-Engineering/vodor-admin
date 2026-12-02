"use client";

import Modal from "@/components/modal";
import { dangerButton, dialogTitle, secondaryButton } from "@/lib/styles";

// Asks before a destructive action. The safe button comes first, so it gets
// the focus: Enter or Esc never confirms by accident.
export default function ConfirmDialog({
  title,
  children,
  action,
  keep = "Cancel",
  onConfirm,
  onClose,
}: {
  title: string;
  children?: React.ReactNode;
  action: string;
  keep?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal label={title} onClose={onClose} narrow>
      <div className="flex flex-col gap-4 p-6">
        <h2 className={dialogTitle}>{title}</h2>
        {children && <p className="text-sm text-muted-foreground">{children}</p>}
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <button type="button" onClick={(e) => e.currentTarget.closest("dialog")?.close()} className={secondaryButton}>
            {keep}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.closest("dialog")?.close();
              onConfirm();
            }}
            className={dangerButton}
          >
            {action}
          </button>
        </div>
      </div>
    </Modal>
  );
}
