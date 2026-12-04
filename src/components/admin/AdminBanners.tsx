import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Image as ImageIcon, Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { BannerImage } from "@/components/banners/BannerCarousel";
import { useAdminBanners } from "@/hooks/use-banners";
import { supabase } from "@/integrations/supabase/client";
import {
  BANNER_RECOMMENDED_HEIGHT,
  BANNER_RECOMMENDED_WIDTH,
  adminBannersKey,
  bannersKey,
  isValidBannerImage,
  uploadBannerImage,
  type Banner,
} from "@/lib/banners";

function normalizeLink(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function toOrder(value: string): number {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function AdminBanners() {
  const queryClient = useQueryClient();
  const banners = useAdminBanners(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Banner | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [imagePath, setImagePath] = useState("");
  const [active, setActive] = useState(true);

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: adminBannersKey });
    queryClient.invalidateQueries({ queryKey: bannersKey });
  }

  function openNew() {
    setEditing(null);
    setTitle("");
    setDescription("");
    setLinkUrl("");
    setSortOrder("0");
    setImagePath("");
    setActive(true);
    setOpen(true);
  }

  function openEdit(banner: Banner) {
    setEditing(banner);
    setTitle(banner.title || "");
    setDescription(banner.description || "");
    setLinkUrl(banner.link_url || "");
    setSortOrder(String(banner.sort_order ?? 0));
    setImagePath(banner.image_url || "");
    setActive(banner.active);
    setOpen(true);
  }

  async function onUpload(file: File) {
    const problem = isValidBannerImage(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    setUploading(true);
    try {
      const path = await uploadBannerImage(file);
      setImagePath(path);
      toast.success("Imagem enviada.");
    } catch {
      toast.error("Falha no upload da imagem. Verifique o bucket 'capas' e as permissões.");
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    if (!imagePath.trim()) {
      toast.error("Envie a imagem do banner.");
      return;
    }
    setSaving(true);
    const payload = {
      title: title.trim(),
      description,
      link_url: normalizeLink(linkUrl),
      sort_order: toOrder(sortOrder),
      image_url: imagePath.trim(),
      active,
    };
    const query = editing
      ? supabase.from("banners").update(payload).eq("id", editing.id)
      : supabase.from("banners").insert(payload);
    const { error } = await query;
    setSaving(false);
    if (error) {
      toast.error("Erro ao salvar banner. Verifique se a tabela 'banners' existe.");
      return;
    }
    toast.success(editing ? "Banner atualizado." : "Banner criado.");
    setOpen(false);
    invalidate();
  }

  async function remove(banner: Banner) {
    if (!confirm("Excluir este banner?")) return;
    const { error } = await supabase.from("banners").delete().eq("id", banner.id);
    if (error) {
      toast.error("Não foi possível excluir o banner.");
      return;
    }
    toast.success("Banner excluído.");
    invalidate();
  }

  async function toggleActive(banner: Banner) {
    const { error } = await supabase
      .from("banners")
      .update({ active: !banner.active })
      .eq("id", banner.id);
    if (error) {
      toast.error("Não foi possível alterar a visibilidade.");
      return;
    }
    invalidate();
  }

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">Banners</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Envie imagens 600 × 400 (JPG ou PNG) para divulgar informações e eventos no topo da aba
            Trilhas. Os banners ativos aparecem para todos os alunos.
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="size-4" /> Novo banner
        </Button>
      </div>

      {banners.isLoading && <Skeleton className="mt-4 h-40 w-full rounded-2xl" />}
      {banners.isError && (
        <p className="mt-4 text-sm text-destructive">
          Não foi possível carregar banners (a tabela 'banners' pode não existir).
        </p>
      )}

      {banners.data && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {banners.data.length === 0 && (
            <p className="text-muted-foreground">Nenhum banner cadastrado.</p>
          )}
          {banners.data.map((banner) => (
            <div
              key={banner.id}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row"
            >
              <div className="aspect-[3/2] w-full max-w-[220px] shrink-0 overflow-hidden rounded-xl bg-surface-raised">
                <BannerImage
                  value={banner.image_url}
                  alt={banner.title || "Banner"}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={banner.active ? "default" : "secondary"}>
                    {banner.active ? "Publicado" : "Rascunho"}
                  </Badge>
                  <span className="text-xs text-muted-foreground">Ordem {banner.sort_order}</span>
                </div>
                <p className="mt-1 truncate font-semibold">{banner.title || "Banner sem título"}</p>
                {banner.description && (
                  <p className="line-clamp-2 text-sm text-muted-foreground">{banner.description}</p>
                )}
                {banner.link_url && (
                  <p className="mt-1 truncate text-xs text-primary">{banner.link_url}</p>
                )}
                <div className="mt-2 flex flex-wrap gap-1">
                  <Button size="sm" variant="outline" onClick={() => openEdit(banner)}>
                    <Pencil className="size-4" /> Editar
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => toggleActive(banner)}>
                    {banner.active ? "Despublicar" : "Publicar"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(banner)}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar banner" : "Novo banner"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label>Título (opcional)</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Imersão de vendas"
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Descrição (opcional)</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Informações ou chamada do evento divulgado no banner."
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Link ao clicar (opcional)</Label>
              <Input
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://... ou /eventos"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Use um endereço completo (https://) ou deixe em branco.
              </p>
            </div>
            <div>
              <Label>Ordem</Label>
              <Input
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                inputMode="numeric"
              />
              <p className="mt-1 text-xs text-muted-foreground">Menor número aparece primeiro.</p>
            </div>
            <div className="flex items-center gap-2 self-start sm:mt-6">
              <Switch checked={active} onCheckedChange={setActive} />
              <Label>Publicado (visível na aba Trilhas)</Label>
            </div>

            <div className="sm:col-span-2 space-y-2 rounded-xl border border-border p-3">
              <Label>Imagem do banner</Label>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="aspect-[3/2] w-full max-w-xs overflow-hidden rounded-xl bg-surface-raised">
                  <BannerImage
                    value={imagePath}
                    alt="Prévia do banner"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex-1 space-y-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                  >
                    {uploading ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Upload className="size-4" />
                    )}
                    {uploading ? "Enviando..." : "Enviar imagem"}
                  </Button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void onUpload(file);
                      e.target.value = "";
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    Formatos: JPG ou PNG. Tamanho máximo: 2 MB.
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Dimensão recomendada: {BANNER_RECOMMENDED_WIDTH} × {BANNER_RECOMMENDED_HEIGHT}{" "}
                    pixels.
                  </p>
                  {!imagePath && (
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <ImageIcon className="size-3" /> A imagem é obrigatória.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={() => void save()} disabled={saving || uploading}>
              {saving ? "Salvando..." : "Salvar banner"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
