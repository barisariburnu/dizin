import { useEffect, useRef, useState, type FormEvent } from "react";
import { Camera, LoaderCircle, Pencil, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Cover, Links, Tag } from "./project-card";
import {
  coverUrl,
  projectTags,
  requestJson,
  safeUrl,
  sources,
  statuses,
  type Panel,
  type Project,
} from "./model";

type Props = {
  panel: Panel;
  open: (value: Panel | null) => void;
  admin: boolean;
  setAdmin: (admin: boolean) => void;
  saved: (value: Project) => void;
  removed: (id: string) => void;
};

function useCover(project?: Project) {
  const [url, setUrl] = useState(project?.liveUrl ?? "");
  const [cover, setCover] = useState<string | null>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [manual, setManual] = useState(!!project?.cover && !project.cover.automatic);
  const controller = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function stop() {
    clearTimeout(timer.current);
    controller.current?.abort();
    controller.current = null;
  }
  useEffect(() => stop, []);

  function capture(address: string, delay = 0) {
    stop();
    setBusy(true);
    setMessage("Ekran görüntüsü alınıyor…");
    const current = new AbortController();
    controller.current = current;
    timer.current = setTimeout(async () => {
      try {
        const response = await fetch("/api/admin/capture", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: address }),
          signal: current.signal,
        });
        const result = await response.json();
        if (current.signal.aborted) return;
        if (!response.ok) throw new Error(result.error);
        setManual(false);
        setCover(result.cover);
        setMessage(result.login ? "Giriş ekranı alındı. Kaydetmeden önce kapağı kontrol edin." : "Ekran görüntüsü hazır.");
      } catch (error) {
        if (!current.signal.aborted)
          setMessage(error instanceof Error ? error.message : "Görüntü alınamadı.");
      } finally {
        if (!current.signal.aborted) setBusy(false);
      }
    }, delay);
  }
  function change(value: string) {
    setUrl(value);
    if (manual) {
      stop();
      setBusy(false);
      setMessage("Elle yüklenen kapak korunur.");
      return;
    }
    stop();
    setBusy(false);
    setMessage("");
    setCover(project?.cover ? null : undefined);
    if (safeUrl(value)) capture(value, 900);
  }
  function remove() {
    stop();
    setManual(false);
    setCover(null);
    setBusy(false);
    setMessage("");
  }
  function upload(file: File) {
    stop();
    setBusy(false);
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 3 * 1024 * 1024) {
      setMessage("En fazla 3 MB boyutunda PNG, JPEG veya WebP yükleyin.");
      return;
    }
    const reader = new FileReader();
    setManual(true);
    setBusy(true);
    reader.onload = () => {
      setCover(String(reader.result));
      setMessage("Görsel yüklendi.");
      setBusy(false);
    };
    reader.onerror = () => {
      setMessage("Dosya okunamadı.");
      setBusy(false);
    };
    reader.readAsDataURL(file);
  }
  const preview = cover === undefined && project ? coverUrl(project) : cover;
  return { url, change, capture, cover, preview, upload, remove, busy, message, automatic: !manual };
}

export function CatalogDialog({ panel, open, admin, setAdmin, saved, removed }: Props) {
  const project = "project" in panel ? panel.project : undefined;
  const image = useCover(project);
  const file = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const close = () => open(null);
  const title = {
    login: "Yönetici girişi",
    create: "Uygulama ekle",
    edit: "Uygulamayı düzenle",
    delete: "Uygulamayı sil",
    details: project?.name,
  }[panel.type];
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || image.busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true);
    setError("");
    try {
      if (panel.type === "login") {
        await requestJson("/api/admin/session", "POST", fields);
        setAdmin(true);
        toast.success("Yönetici girişi yapıldı.");
      } else if (panel.type === "delete") {
        await requestJson("/api/projects/" + panel.project.id, "DELETE");
        removed(panel.project.id);
        toast.success("Uygulama silindi.");
      } else {
        const record = await requestJson(
          project ? "/api/projects/" + project.id : "/api/projects",
          project ? "PUT" : "POST",
          { ...fields, source: fields.source || null, cover: image.cover, automatic: image.automatic },
        );
        saved(record);
        toast.success(project ? "Uygulama güncellendi." : "Uygulama eklendi.");
      }
      close();
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "İşlem tamamlanamadı.";
      if (message.includes("Oturumunuz")) {
        setAdmin(false);
        close();
        toast.error(message);
      } else setError(message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(value) => {
        if (!value && !saving) close();
      }}
    >
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg" showCloseButton={!saving}>
        <DialogHeader>
          <DialogTitle className="pr-6 wrap-anywhere">{title}</DialogTitle>
          <DialogDescription className={panel.type === "delete" ? "wrap-anywhere" : "sr-only"}>
            {panel.type === "delete"
              ? `“${project?.name}” ve kapak görseli kalıcı olarak silinecek. Bu işlem geri alınamaz.`
              : "Dizin uygulama kataloğu"}
          </DialogDescription>
        </DialogHeader>
        {panel.type === "details" && project ? (
          <>
            <div className="overflow-hidden rounded-lg [&_img.cover]:h-auto [&_img.cover]:max-h-[45vh] [&_img.cover]:object-contain">
              <Cover project={project} />
            </div>
            <p className="text-sm text-muted-foreground">
              {[project.source && sources[project.source], statuses[project.status]]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p className="text-sm whitespace-pre-wrap wrap-anywhere">{project.description}</p>
            <div className="flex flex-wrap gap-1">
              {projectTags(project.tags).map((tag) => (
                <Tag name={tag} key={tag} />
              ))}
            </div>
            <div className="grid gap-2 text-sm [&_a]:flex [&_a]:items-center [&_a]:gap-2 [&_a]:wrap-anywhere [&_a]:underline [&_svg]:size-4 [&_svg]:shrink-0">
              <Links project={project} expanded />
            </div>
            {admin && (
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => open({ type: "delete", project })}>
                  <Trash2 />
                  Sil
                </Button>
                <Button onClick={() => open({ type: "edit", project })}>
                  <Pencil />
                  Düzenle
                </Button>
              </div>
            )}
          </>
        ) : (
          <form className="dialog-form" onSubmit={submit}>
            {panel.type === "login" && (
              <>
                <label>
                  Kullanıcı adı
                  <input name="username" autoComplete="username" required />
                </label>
                <label>
                  Parola
                  <input type="password" name="password" autoComplete="current-password" required />
                </label>
              </>
            )}
            {(panel.type === "create" || panel.type === "edit") && (
              <>
                <label>
                  Uygulama adı
                  <input name="name" required maxLength={120} defaultValue={project?.name} />
                </label>
                <label>
                  Açıklama
                  <textarea
                    aria-label="Açıklama"
                    name="description"
                    rows={2}
                    required
                    maxLength={3000}
                    defaultValue={project?.description}
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label>
                    Kaynak
                    <select name="source" defaultValue={project ? project.source || "" : "INTERNAL"}>
                      <option value="">Belirtilmedi</option>
                      {Object.entries(sources).map(([value, name]) => (
                        <option key={value} value={value}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Durum
                    <select name="status" defaultValue={project?.status || "ACTIVE"}>
                      {Object.entries(statuses).map(([value, name]) => (
                        <option key={value} value={value}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label>
                  Yayın adresi
                  <input
                    type="url"
                    name="liveUrl"
                    placeholder="https://"
                    maxLength={2048}
                    value={image.url}
                    onChange={(e) => image.change(e.target.value)}
                  />
                </label>
                <div className="space-y-2">
                  <p className="text-sm font-medium">Kapak görseli</p>
                  {image.preview && (
                    <img
                      src={image.preview}
                      alt="Kapak önizlemesi"
                      className="h-28 w-full rounded-md bg-muted object-contain"
                    />
                  )}
                  <div className="flex gap-2 flex-wrap">
                    <input
                      hidden
                      ref={file}
                      type="file"
                      aria-label="Kapak dosyası"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => {
                        const picked = e.target.files?.[0];
                        if (picked) image.upload(picked);
                        e.target.value = "";
                      }}
                    />
                    <Button type="button" variant="outline" size="sm" onClick={() => file.current?.click()}>
                      <Upload />
                      Görsel yükle
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!safeUrl(image.url) || image.busy}
                      onClick={() => image.capture(image.url)}
                    >
                      {image.busy ? <LoaderCircle className="animate-spin" /> : <Camera />}Ekran görüntüsü
                      al
                    </Button>
                    {(image.preview || image.busy) && (
                      <Button type="button" variant="ghost" size="sm" onClick={image.remove}>
                        <X />
                        {image.busy ? "Durdur" : "Kaldır"}
                      </Button>
                    )}
                  </div>
                  <p role="status" className="text-xs text-muted-foreground">
                    {image.message ||
                      (image.preview
                        ? "Mevcut kapak korunur."
                        : "Yayın adresinden otomatik alınır. Görsel yoksa varsayılan simge kullanılır.")}
                  </p>
                </div>
                <label>
                  GitHub deposu (isteğe bağlı)
                  <input
                    type="url"
                    name="githubUrl"
                    maxLength={2048}
                    placeholder="https://github.com/"
                    defaultValue={project?.githubUrl || ""}
                  />
                </label>
                <label>
                  Etiketler
                  <input
                    name="tags"
                    placeholder="Virgülle ayırın"
                    maxLength={500}
                    defaultValue={project?.tags}
                  />
                </label>
              </>
            )}
            {error && (
              <p role="alert" className="text-destructive text-sm">
                {error}
              </p>
            )}
            <div className="buttons">
              <Button type="button" variant="outline" disabled={saving} onClick={close}>
                Vazgeç
              </Button>
              <Button
                disabled={saving || image.busy}
                variant={panel.type === "delete" ? "destructive" : "default"}
              >
                {panel.type === "login"
                  ? "Giriş yap"
                  : panel.type === "delete"
                    ? "Kalıcı olarak sil"
                    : "Kaydet"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
