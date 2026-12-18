"use client";

import { useState, type ReactNode } from "react";
import {
  Archive,
  Bookmark,
  Building2,
  ChevronDown,
  ChevronRight,
  Code2,
  Hammer,
  LogOut,
  Search,
  ShieldCheck,
  Star,
  Tag as TagIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { collections, type Collection, type Status } from "./model";
import { Tag } from "./project-card";

const icons = { all: Bookmark, INTERNAL: Building2, OPEN_SOURCE: Code2, favorites: Star };

function Group({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <SidebarGroup className="p-0">
      <SidebarGroupLabel className="px-0 text-[10px] font-semibold tracking-wider text-muted-foreground">
        <button aria-expanded={open} onClick={() => setOpen(!open)} className="flex items-center gap-1.5">
          <ChevronDown className={open ? "size-3.5" : "size-3.5 -rotate-90"} />
          {label}
        </button>
      </SidebarGroupLabel>
      {open && children}
    </SidebarGroup>
  );
}

type Props = {
  admin: boolean;
  account: () => void;
  query: string;
  search: (value: string) => void;
  counts: Record<Collection, number>;
  collection: Collection;
  select: (value: Collection) => void;
  tags: string[];
  selected: string[];
  toggle: (tag: string) => void;
  status: Status;
  setStatus: (status: Status) => void;
};

export function BookmarksSidebar({
  admin,
  account,
  query,
  search,
  counts,
  collection,
  select,
  tags,
  selected,
  toggle,
  status,
  setStatus,
}: Props) {
  const { setOpenMobile } = useSidebar();
  const close = () => setOpenMobile(false);
  return (
    <Sidebar collapsible="offcanvas" className="lg:border-r-0!">
      <SidebarHeader className="p-5 pb-0">
        <button
          onClick={() => {
            select("all");
            close();
          }}
          className="flex items-center gap-2 text-left"
        >
          <span className="size-7 rounded-full bg-linear-to-br from-blue-400 via-indigo-500 to-violet-500 ring-1 ring-white/40 shadow-lg" />
          <span className="font-medium">Dizin</span>
        </button>
      </SidebarHeader>
      <SidebarContent className="px-5 pt-5">
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            id="sidebar-search"
            aria-label="Katalogda ara"
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") close();
            }}
            placeholder="Uygulama ara..."
            className="pl-9 pr-12 h-9 bg-background"
          />
          <kbd className="hidden md:block absolute right-2 top-1/2 -translate-y-1/2 bg-muted px-1.5 py-0.5 rounded text-[11px] text-muted-foreground font-medium">
            Ctrl K
          </kbd>
        </div>
        <Group label="KOLEKSİYONLAR">
          <SidebarMenu className="mt-2">
            {(["all", "INTERNAL", "OPEN_SOURCE"] as const).map((key) => {
              const Icon = icons[key];
              const active = collection === key && status === "all";
              return (
                <SidebarMenuItem key={key}>
                  <SidebarMenuButton
                    isActive={active}
                    className="h-[38px]"
                    onClick={() => {
                      select(key);
                      close();
                    }}
                  >
                    <Icon />
                    <span className="flex-1">{collections[key]}</span>
                    <span className="text-muted-foreground text-xs">{counts[key]}</span>
                    {active && <ChevronRight className="text-muted-foreground opacity-60" />}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </Group>
        {!!tags.length && (
          <Group label="ETİKETLER">
            <div className="flex flex-wrap gap-1.5 mt-2">
              {tags.map((tag) => (
                <button
                  className="max-w-full rounded-md"
                  key={tag}
                  aria-pressed={selected.includes(tag)}
                  onClick={() => {
                    toggle(tag);
                    close();
                  }}
                >
                  <Tag name={tag} icon={<TagIcon className="size-3 shrink-0" />} />
                </button>
              ))}
            </div>
          </Group>
        )}
        <SidebarMenu>
          <SidebarMenuButton
            className="h-[38px]"
            isActive={collection === "favorites"}
            onClick={() => {
              select("favorites");
              close();
            }}
          >
            <Star />
            Favorilerim
          </SidebarMenuButton>
          <SidebarMenuButton
            className="h-[38px]"
            isActive={status === "DEVELOPMENT"}
            onClick={() => {
              select("all");
              setStatus("DEVELOPMENT");
              close();
            }}
          >
            <Hammer />
            Geliştirmede
          </SidebarMenuButton>
          <SidebarMenuButton
            className="h-[38px]"
            isActive={status === "ARCHIVED"}
            onClick={() => {
              select("all");
              setStatus("ARCHIVED");
              close();
            }}
          >
            <Archive />
            Arşiv
          </SidebarMenuButton>
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter className="px-5 pb-5">
        <Button
          variant="outline"
          onClick={() => {
            close();
            account();
          }}
        >
          {admin ? (
            <>
              <LogOut />
              Çıkış yap
            </>
          ) : (
            <>
              <ShieldCheck />
              Yönetici girişi
            </>
          )}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
