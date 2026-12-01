"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import ConfirmDialog from "@/components/confirm-dialog";
import LoadError from "@/components/load-error";
import Pager from "@/components/pager";
import { ApiError, deleteInquiry, inquiriesQuery, setInquiryRead, type Inquiry } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { alertBox, eyebrow, filterPill, pageTitle, smallButton } from "@/lib/styles";
import { useUrlState } from "@/lib/use-url-state";

// The shop's contact form. ?unread=true and ?page filter the list.
export default function MessagesView() {
  const { params, page, set } = useUrlState();
  const unread = params.get("unread") === "true";
  const list = useQuery(inquiriesQuery({ unread, page }));

  return (
    <section className="flex flex-col gap-8">
      <header>
        <p className={eyebrow}>Contact form</p>
        <h1 className={`${pageTitle} mt-2`}>Messages</h1>
        <p className="mt-2 text-sm">What shoppers sent from the contact page, newest first.</p>
      </header>

      <div role="group" aria-label="Show" className="flex gap-2">
        {[
          ["All", false],
          ["Unread", true],
        ].map(([label, u]) => (
          <button
            key={String(label)}
            type="button"
            aria-pressed={unread === u}
            onClick={() => set({ unread: u ? "true" : null, page: null })}
            className={filterPill}
          >
            {label}
          </button>
        ))}
      </div>

      {list.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : list.isError ? (
        <LoadError error={list.error} retry={list.refetch} />
      ) : list.data.inquiries.length === 0 ? (
        <p className="text-sm">{unread ? "No unread messages." : "No messages yet."}</p>
      ) : (
        <>
          <ul className="flex flex-col gap-4">
            {list.data.inquiries.map((m) => (
              <Message key={m.id} m={m} />
            ))}
          </ul>
          <Pager meta={list.data.meta} onPage={(p) => set({ page: p })} />
        </>
      )}
    </section>
  );
}

function Message({ m }: { m: Inquiry }) {
  const queryClient = useQueryClient();
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["inquiries"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] }); // unread count
  };
  const toggle = useMutation({ mutationFn: () => setInquiryRead(m.id, !m.read), onSuccess: refresh });
  const remove = useMutation({ mutationFn: () => deleteInquiry(m.id), onSuccess: refresh });
  const error = toggle.error ?? remove.error;
  const [confirming, setConfirming] = useState(false);

  return (
    <li
      aria-label={`Message from ${m.name}`}
      className={`flex flex-col gap-3 rounded-xl border p-5 text-sm shadow-sm ${m.read ? "bg-card" : "border-primary/40 bg-accent/50"}`}
    >
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="font-medium">
          {!m.read && <span aria-label="Unread" className="mr-2 inline-block size-2 rounded-full bg-primary" />}
          {m.name}
        </p>
        {m.phone && (
          <a href={`tel:${m.phone}`} className="underline underline-offset-4">
            {m.phone}
          </a>
        )}
        {m.email && (
          <a href={`mailto:${m.email}`} className="underline underline-offset-4">
            {m.email}
          </a>
        )}
        <span className="ml-auto text-xs text-muted-foreground">{dateTime(m.created_at)}</span>
      </div>
      <p className="whitespace-pre-line">{m.message}</p>
      {error && (
        <p role="alert" className={alertBox}>
          {error instanceof ApiError ? error.message : "Can't reach the server. Try again."}
        </p>
      )}
      <div className="flex gap-3">
        <button type="button" disabled={toggle.isPending} onClick={() => toggle.mutate()} className={smallButton}>
          {m.read ? "Mark unread" : "Mark read"}
        </button>
        <button
          type="button"
          disabled={remove.isPending}
          onClick={() => setConfirming(true)}
          className="cursor-pointer text-xs text-red-600 underline-offset-4 hover:underline disabled:opacity-50"
        >
          Delete
        </button>
        {confirming && (
          <ConfirmDialog
            title={`Delete the message from ${m.name}?`}
            action="Delete"
            onConfirm={() => remove.mutate()}
            onClose={() => setConfirming(false)}
          />
        )}
      </div>
    </li>
  );
}
