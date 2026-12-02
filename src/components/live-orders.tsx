"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { API_URL } from "@/lib/api";
import { taka } from "@/lib/format";

type Placed = { id: string; number: number; name: string; total: number };

const soundKey = "vodor-order-sound"; // "off" mutes; anything else plays
const soundOn = () => {
  try {
    return localStorage.getItem(soundKey) !== "off";
  } catch {
    return true;
  }
};

// Two rising notes, made here so there's no sound file to load. The browser plays it once someone
// has clicked or typed on the page since it loaded; before that it stays silent and the pop-up still shows.
let audio: AudioContext | undefined;
function chime() {
  audio ??= new AudioContext();
  void audio.resume();
  const t = audio.currentTime;
  for (const [freq, at] of [
    [880, 0],
    [1320, 0.15],
  ]) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t + at);
    gain.gain.exponentialRampToValueAtTime(0.3, t + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.4);
    osc.connect(gain).connect(audio.destination);
    osc.start(t + at);
    osc.stop(t + at + 0.45);
  }
}

// Every page of the admin, for staff with the orders section: the API pushes each new order the
// moment the shop takes it, so lists refresh, a chime plays and a card shows until it's dismissed.
export default function LiveOrders() {
  const queryClient = useQueryClient();
  const [cards, setCards] = useState<Placed[]>([]);

  useEffect(() => {
    let source: EventSource;
    let retry: ReturnType<typeof setTimeout>;
    const refresh = () => {
      for (const key of [["orders"], ["dashboard"], ["customers"], ["stock"], ["products"], ["sales"]]) {
        queryClient.invalidateQueries({ queryKey: key });
      }
    };
    const open = (again: boolean) => {
      source = new EventSource(`${API_URL}/v1/admin/orders/stream`, { withCredentials: true });
      if (again) source.onopen = refresh; // catch what came in while it was away
      source.addEventListener("placed", (e) => {
        const o: Placed = JSON.parse(e.data);
        setCards((cs) => [o, ...cs].slice(0, 3));
        refresh();
        if (soundOn()) chime();
      });
      // The browser retries a dropped connection itself, but gives up on an error status (a deploy's
      // brief 502): open a new one shortly.
      source.onerror = () => {
        if (source.readyState === EventSource.CLOSED) retry = setTimeout(() => open(true), 5000);
      };
    };
    open(false);
    return () => {
      clearTimeout(retry);
      source.close();
    };
  }, [queryClient]);

  if (cards.length === 0) return null;
  return (
    <div role="status" className="fixed right-4 bottom-4 z-50 flex w-72 flex-col gap-2">
      {cards.map((o) => (
        <div key={o.id} className="flex items-start gap-3 rounded-lg border bg-background p-3 text-sm shadow-lg">
          <Bell className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <div className="flex-1">
            <p className="font-medium">New order #{o.number}</p>
            <p className="text-muted-foreground">
              {o.name} · {taka(o.total)}
            </p>
            <Link
              href={`/orders?id=${o.id}`}
              onClick={() => setCards((cs) => cs.filter((c) => c.id !== o.id))}
              className="mt-1 inline-block text-xs underline underline-offset-4"
            >
              View order
            </Link>
          </div>
          <button
            type="button"
            aria-label={`Dismiss order #${o.number}`}
            onClick={() => setCards((cs) => cs.filter((c) => c.id !== o.id))}
            className="-m-1 inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

/** The new-order chime's on/off switch; this browser remembers it. */
export function SoundToggle({ className, textClass, title }: { className: string; textClass: string; title?: string }) {
  const [on, setOn] = useState(() => typeof window === "undefined" || soundOn());
  const toggle = () => {
    try {
      localStorage.setItem(soundKey, on ? "off" : "on");
    } catch {}
    setOn(!on);
    if (!on) chime(); // a click is what lets the browser play it: a sample, and sound for the rest of the visit
  };
  const Icon = on ? Bell : BellOff;
  return (
    <button type="button" aria-pressed={on} onClick={toggle} title={title} className={className}>
      <Icon className="size-4 shrink-0" />
      <span className={textClass}>
        New order sound <span className="text-xs opacity-60">{on ? "on" : "off"}</span>
      </span>
    </button>
  );
}
