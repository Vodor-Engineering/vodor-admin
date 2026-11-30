"use client";

import { useEffect, useRef } from "react";

// A modal <dialog>: the browser handles focus, Esc and the backdrop. A
// <form method="dialog"> button inside closes it.
export default function Modal({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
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
      onClose={onClose}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto bg-bg text-ink shadow-[0_12px_40px_rgba(10,23,36,.25)] backdrop:bg-navy/50"
    >
      {children}
    </dialog>
  );
}
