"use client";

import { useEffect, useRef } from "react";

// A modal <dialog>: the browser handles focus, Esc and the backdrop. A
// <form method="dialog"> button inside closes it.
export default function Modal({
  label,
  onClose,
  narrow,
  children,
}: {
  label: string;
  onClose: () => void;
  narrow?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      // React bubbles a nested dialog's close (a ConfirmDialog inside), so only react to our own.
      onClose={(e) => e.target === e.currentTarget && onClose()}
      className={`m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] ${narrow ? "max-w-md" : "max-w-2xl"} overflow-y-auto rounded-lg border bg-background text-foreground shadow-lg backdrop:bg-black/50`}
    >
      {children}
    </dialog>
  );
}
