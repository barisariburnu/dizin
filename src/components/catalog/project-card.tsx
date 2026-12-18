import { useState } from "react";
import {
  AppWindow,
  Calendar,
  Copy,
  Ellipsis,
  ExternalLink,
  FileText,
  Github,
  Heart,
  Info,
  Landmark,
  Package,
  Pencil,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { coverUrl, normalize, projectTags, safeUrl, type Panel, type Project } from "./model";

const artwork = new Map([
  ["grafana", ["orange", "grafana"]],
  ["nextcloud", ["blue", "nextcloud"]],
  ["gitlab", ["red", "gitlab-icon"]],
  ["mattermost", ["blue", "mattermost-icon"]],
  ["metabase", ["blue", "metabase"]],
  ["postgresql", ["blue", "postgresql"]],
  ["prometheus", ["orange", "prometheus"]],
]);
const symbols = new Map<string, [string, typeof AppWindow]>([
  ["insan kaynaklari", ["violet", Users]],
  ["belge yonetimi", ["cyan", FileText]],
  ["toplanti yonetimi", ["pink", Calendar]],
  ["stok takibi", ["orange", Package]],
  ["vatandas portali", ["violet", Landmark]],
]);

export function Cover({ project }: { project: Project }) {
  const [failed, setFailed] = useState<string>();
  const image = coverUrl(project);
  const name = normalize(project.name);
  const [color, logo] = artwork.get(name) || [];
  const [tone, Icon] = symbols.get(name) ?? ["blue", AppWindow];
  if (image && failed !== image)
    return (
      <img
        className="cover object-cover"
        src={image}
        loading="lazy"
        alt={project.name + " ekran görüntüsü"}
        onError={() => setFailed(image)}
      />
    );
  return (
    <span className="cover" data-tone={color || tone} aria-hidden="true">
      <span className="symbol">
        {logo ? <img alt="" src={`/apps/${logo}.svg`} /> : <Icon strokeWidth={2.1} />}
      </span>
    </span>
  );
}

const tagColors: Record<string, string> = {
  İzleme: "orange",
  Veri: "teal",
  Kurumsal: "green",
  İK: "violet",
  Yönetim: "amber",
  Geliştirme: "pink",
  Toplantı: "pink",
  İletişim: "red",
  Mobil: "violet",
};

export function Tag({ name, icon }: { name: string; icon?: React.ReactNode }) {
  return (
    <span className="tag" data-tone={tagColors[name] || "blue"} title={name}>
      {icon}
      <span className="truncate">{name}</span>
    </span>
  );
}

export function Links({ project, expanded = false }: { project: Project; expanded?: boolean }) {
  const github = safeUrl(project.githubUrl);
  const live = safeUrl(project.liveUrl);
  return (
    <>
      {github && (
        <a
          href={github}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={project.name + " GitHub deposu"}
          title={github}
        >
          <Github />
          {expanded && github}
        </a>
      )}
      {live && (
        <a
          href={live}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={project.name + " uygulamasını aç"}
          title={live}
        >
          <ExternalLink />
          {expanded && live}
        </a>
      )}
    </>
  );
}

type Props = {
  project: Project;
  admin: boolean;
  favorite: boolean;
  toggle: () => void;
  open: (panel: Panel) => void;
};

export function ProjectCard({ project, admin, favorite, toggle, open }: Props) {
  const tags = projectTags(project.tags);
  const live = safeUrl(project.liveUrl);
  const details = () => open({ type: "details", project });
  return (
    <article className="app-card">
      <button className="art" onClick={details} aria-label={project.name + " ayrıntıları"}>
        <Cover project={project} />
      </button>
      <div className="quick-actions">
        <button
          aria-label={project.name + (favorite ? " favorilerden çıkar" : " favorilere ekle")}
          aria-pressed={favorite}
          onClick={toggle}
        >
          <Heart className={favorite ? "fill-rose-500 text-rose-500" : ""} />
        </button>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger aria-label={project.name + " işlemleri"}>
            <Ellipsis />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={details}>
              <Info />
              Ayrıntılar
            </DropdownMenuItem>
            {live && (
              <DropdownMenuItem
                onSelect={async () => {
                  try {
                    await navigator.clipboard.writeText(live);
                    toast.success("Yayın adresi kopyalandı.");
                  } catch {
                    toast.error("Adres kopyalanamadı.");
                  }
                }}
              >
                <Copy />
                Adresi kopyala
              </DropdownMenuItem>
            )}
            {admin && (
              <>
                <DropdownMenuItem onSelect={() => open({ type: "edit", project })}>
                  <Pencil />
                  Düzenle
                </DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onSelect={() => open({ type: "delete", project })}>
                  <Trash2 />
                  Sil
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="app-info">
        <button className="min-w-0 text-left" onClick={details}>
          <h3 className="truncate" title={project.name}>
            {project.name}
          </h3>
          <p className="line-clamp-2 wrap-anywhere">{project.description}</p>
        </button>
        <div className="app-meta">
          <div className="flex min-w-0 gap-1.5">
            {tags.slice(0, 2).map((name) => (
              <Tag key={name} name={name} />
            ))}
          </div>
          <div className="flex items-center gap-1">
            <Links project={project} />
          </div>
        </div>
      </div>
    </article>
  );
}
