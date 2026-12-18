"use client";

import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { toast } from "sonner";
import { SidebarProvider } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { BookmarksSidebar } from "./sidebar";
import { BookmarksHeader } from "./header";
import { StatsCards } from "./stats-cards";
import { ProjectCard } from "./project-card";
import { CatalogDialog } from "./dialogs";
import {
  collections,
  normalize,
  projectTags,
  requestJson,
  statuses,
  type Collection,
  type Panel,
  type Project,
  type Sort,
  type Status,
} from "./model";

const favoritesKey = "dizin.favorites.v1";

export function Catalog({
  initialProjects,
  initialAdmin,
}: {
  initialProjects: Project[];
  initialAdmin: boolean;
}) {
  const [projects, setProjects] = useState(initialProjects);
  const [admin, setAdmin] = useState(initialAdmin);
  const [panel, open] = useState<Panel | null>(null);
  const [query, search] = useState("");
  const [status, setStatus] = useState<Status>("all");
  const [collection, setCollection] = useState<Collection>("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [sort, setSort] = useState<Sort>("newest");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [favorites, setFavorites] = useState<string[]>([]);
  const content = useRef<HTMLElement>(null);

  useEffect(() => {
    function restore() {
      try {
        const ids = JSON.parse(localStorage.getItem(favoritesKey) || "[]");
        if (Array.isArray(ids)) setFavorites(ids);
      } catch {
        /* Storage may be disabled. */
      }
    }
    function shortcut(event: KeyboardEvent) {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        !document.querySelector('[role="dialog"]')
      ) {
        event.preventDefault();
        document.querySelector<HTMLInputElement>("header input")?.focus();
      }
    }
    restore();
    window.addEventListener("storage", restore);
    window.addEventListener("keydown", shortcut);
    return () => {
      window.removeEventListener("storage", restore);
      window.removeEventListener("keydown", shortcut);
    };
  }, []);

  function favorite(id: string) {
    const next = favorites.includes(id) ? favorites.filter((value) => value !== id) : [...favorites, id];
    setFavorites(next);
    try {
      localStorage.setItem(favoritesKey, JSON.stringify(next));
    } catch {
      toast.error("Favoriler bu tarayıcıda kalıcı olarak saklanamadı.");
    }
  }
  function select(key: Collection) {
    setCollection(key);
    setSelected([]);
    setStatus("all");
    search("");
    content.current?.scrollTo(0, 0);
  }
  async function account() {
    if (!admin) return open({ type: "login" });
    try {
      await requestJson("/api/admin/session", "DELETE");
      setAdmin(false);
      toast.success("Çıkış yapıldı.");
    } catch {
      toast.error("Çıkış yapılamadı. Tekrar deneyin.");
    }
  }

  const counts = {
    all: projects.length,
    favorites: projects.filter((p) => favorites.includes(p.id)).length,
    INTERNAL: projects.filter((p) => p.source === "INTERNAL").length,
    OPEN_SOURCE: projects.filter((p) => p.source === "OPEN_SOURCE").length,
  };
  const tags = [...new Set(projects.flatMap((p) => projectTags(p.tags)))];
  const term = normalize(query.trim());
  const visible = projects
    .filter(
      (p) =>
        (collection === "all" ||
          (collection === "favorites" ? favorites.includes(p.id) : collection === p.source)) &&
        (status === "all" || p.status === status) &&
        selected.every((tag) => projectTags(p.tags).includes(tag)) &&
        (!term ||
          normalize([p.name, p.description, p.tags, p.liveUrl, p.githubUrl].join(" ")).includes(term)),
    )
    .sort((a, b) => {
      if (sort === "az" || sort === "za")
        return a.name.localeCompare(b.name, "tr") * (sort === "az" ? 1 : -1);
      return a.createdAt.localeCompare(b.createdAt) * (sort === "newest" ? -1 : 1);
    });

  return (
    <SidebarProvider className="bg-sidebar">
      <BookmarksSidebar
        admin={admin}
        account={account}
        query={query}
        search={search}
        counts={counts}
        collection={collection}
        select={select}
        tags={tags}
        selected={selected}
        toggle={(tag) =>
          setSelected(selected.includes(tag) ? selected.filter((t) => t !== tag) : [...selected, tag])
        }
        status={status}
        setStatus={setStatus}
      />
      <div className="h-svh min-w-0 overflow-hidden lg:p-2 w-full">
        <div className="lg:border lg:rounded-md overflow-hidden flex flex-col items-center justify-start h-full w-full bg-background">
          <BookmarksHeader
            viewMode={view}
            setViewMode={setView}
            searchQuery={query}
            setSearchQuery={search}
            sortBy={sort}
            setSortBy={setSort}
            filterType={status}
            setFilterType={setStatus}
            admin={admin}
            onAction={() => open({ type: admin ? "create" : "login" })}
          />
          <main ref={content} className="flex-1 w-full overflow-auto">
            <div className="p-4 md:p-6 space-y-6">
              <StatsCards values={[counts.all, counts.favorites, counts.INTERNAL, counts.OPEN_SOURCE]} />
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold">
                      {collections[collection]}
                      {status !== "all" && " · " + statuses[status]}
                    </h2>
                    <p className="text-sm text-muted-foreground" aria-live="polite">
                      {visible.length} uygulama
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {selected.map((tag) => (
                      <Button
                        size="sm"
                        variant="secondary"
                        key={tag}
                        onClick={() => setSelected(selected.filter((t) => t !== tag))}
                      >
                        {tag}
                        <X />
                      </Button>
                    ))}
                    {(query || selected.length > 0 || status !== "all") && (
                      <Button size="sm" variant="ghost" onClick={() => select(collection)}>
                        Filtreleri temizle
                      </Button>
                    )}
                  </div>
                </div>
                <div
                  className={
                    view === "grid"
                      ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
                      : "app-list flex flex-col gap-2"
                  }
                >
                  {visible.map((project) => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      admin={admin}
                      open={open}
                      favorite={favorites.includes(project.id)}
                      toggle={() => favorite(project.id)}
                    />
                  ))}
                </div>
                {!visible.length && (
                  <div className="flex flex-col items-center py-12 text-center gap-2">
                    <Search className="text-muted-foreground" />
                    <h3 className="text-lg font-medium">
                      {projects.length ? "Uygulama bulunamadı" : "Henüz uygulama yok"}
                    </h3>
                    {projects.length ? (
                      <Button variant="outline" onClick={() => select("all")}>
                        Tüm uygulamaları göster
                      </Button>
                    ) : (
                      <Button onClick={() => open({ type: admin ? "create" : "login" })}>
                        {admin ? "İlk uygulamayı ekle" : "Yönetici girişi"}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </main>
        </div>
      </div>
      {panel && (
        <CatalogDialog
          panel={panel}
          open={open}
          admin={admin}
          setAdmin={setAdmin}
          saved={(project) => {
            setProjects([project, ...projects.filter((p) => p.id !== project.id)]);
            select("all");
            setSort("newest");
          }}
          removed={(id) => {
            setProjects(projects.filter((p) => p.id !== id));
            if (favorites.includes(id)) favorite(id);
            select("all");
          }}
        />
      )}
    </SidebarProvider>
  );
}
