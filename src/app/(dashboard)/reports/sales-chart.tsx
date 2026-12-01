"use client";

import {
  CategoryScale,
  Chart,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type Plugin,
} from "chart.js";
import { useEffect, useRef } from "react";
import type { SalesReport } from "@/lib/api";
import { dayLabel, dayStart, taka } from "@/lib/format";

Chart.register(LineController, LineElement, PointElement, CategoryScale, LinearScale, Filler, Tooltip);

const shortDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Dhaka" });
const compact = new Intl.NumberFormat("en-US", { notation: "compact" });

// Sales per day as an area: one series, so no legend; the day table below is its
// table view. Hovering anywhere snaps to the nearest day.
export default function SalesChart({ days }: { days: SalesReport["days"] }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const css = getComputedStyle(document.documentElement);
    const token = (name: string) => css.getPropertyValue(name).trim();
    const [series, line, text, surface, tooltipBg, tooltipText] = [
      "--color-chart",
      "--color-border",
      "--color-muted-foreground",
      "--color-card",
      "--color-foreground",
      "--color-background",
    ].map(token);
    const font = { family: getComputedStyle(document.body).fontFamily, size: 11 };
    // Axis ticks in full under 10,000, compact once the axis reaches it.
    const tick = Math.max(...days.map((d) => d.sales)) >= 10_000 ? (n: number) => `৳${compact.format(n)}` : taka;

    // A hairline at the hovered day: the reader aims at a date, not at a 2px line.
    const crosshair: Plugin<"line"> = {
      id: "crosshair",
      afterDatasetsDraw: (chart) => {
        const [active] = chart.getActiveElements();
        if (!active) return;
        const { ctx, chartArea } = chart;
        const x = Math.round(active.element.x) + 0.5;
        ctx.save();
        ctx.strokeStyle = line;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, chartArea.top);
        ctx.lineTo(x, chartArea.bottom);
        ctx.stroke();
        ctx.restore();
      },
    };

    const chart = new Chart(canvas.current!, {
      type: "line",
      data: {
        labels: days.map((d) => d.date),
        datasets: [
          {
            data: days.map((d) => d.sales),
            borderColor: series,
            borderWidth: 2,
            borderJoinStyle: "round",
            borderCapStyle: "round",
            backgroundColor: `${series}1a`, // a 10% wash
            fill: "origin",
            pointRadius: days.length === 1 ? 4 : 0, // a one-day range has no line to draw
            pointBackgroundColor: series,
            pointBorderColor: surface,
            pointBorderWidth: 2,
            pointHoverRadius: 4,
            pointHoverBorderWidth: 2,
            pointHoverBorderColor: surface,
            pointHoverBackgroundColor: series,
          },
        ],
      },
      options: {
        animation: false,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        scales: {
          x: {
            offset: days.length === 1, // centre a lone day instead of pinning it to the axis
            grid: { display: false },
            border: { color: line },
            ticks: {
              color: text,
              font,
              maxRotation: 0,
              autoSkipPadding: 16,
              callback: (_, i) => shortDay.format(dayStart(days[i].date)),
            },
          },
          y: {
            beginAtZero: true,
            suggestedMax: 1000, // a range with no sales still gets a readable axis
            grid: { color: line },
            border: { display: false },
            ticks: { color: text, font, maxTicksLimit: 5, precision: 0, callback: (v) => tick(Number(v)) },
          },
        },
        plugins: {
          tooltip: {
            displayColors: false,
            backgroundColor: tooltipBg,
            titleColor: tooltipText,
            bodyColor: tooltipText,
            titleFont: { ...font, weight: "normal" },
            bodyFont: { ...font, size: 12 },
            padding: 10,
            cornerRadius: 4,
            callbacks: {
              title: ([item]) => dayLabel(days[item.dataIndex].date),
              label: ({ dataIndex }) => {
                const d = days[dataIndex];
                return [`${taka(d.sales)} sales`, `${taka(d.revenue)} revenue`, `${d.orders} ${d.orders === 1 ? "order" : "orders"}`];
              },
            },
          },
        },
      },
      plugins: [crosshair],
    });
    return () => chart.destroy();
  }, [days]);

  const total = days.reduce((sum, d) => sum + d.sales, 0);
  return (
    <div className="relative h-64">
      <canvas
        ref={canvas}
        role="img"
        aria-label={`Sales by day, ${dayLabel(days[0].date)} to ${dayLabel(days.at(-1)!.date)}: ${taka(total)} in all. Every day is in the table below.`}
      />
    </div>
  );
}
