"use client";

import { Bookmark, Star, Code2, Building2 } from "lucide-react";
const stats = [
  {
    label: "Toplam uygulama",
    icon: Bookmark,
    color: "bg-blue-500/10 text-blue-500",
  },
  {
    label: "Favorilerim",
    icon: Star,
    color: "bg-amber-500/10 text-amber-500",
  },
  {
    label: "Kurum içi",
    icon: Building2,
    color: "bg-violet-500/10 text-violet-500",
  },
  {
    label: "Açık kaynak",
    icon: Code2,
    color: "bg-emerald-500/10 text-emerald-500",
  },
];

export function StatsCards({ values }: { values: number[] }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-4">
      {stats.map((stat, index) => (
        <div
          key={stat.label}
          className="flex items-center gap-2 md:gap-4 p-3 md:p-4 rounded-xl border bg-card"
        >
          <div
            className={`shrink-0 size-8 md:size-10 rounded-lg ${stat.color} flex items-center justify-center`}
          >
            <stat.icon className="size-5" />
          </div>
          <div>
            <p className="text-2xl font-bold">{values[index]}</p>
            <p className="text-xs sm:text-sm text-muted-foreground">{stat.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
