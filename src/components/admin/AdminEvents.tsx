import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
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
import { EventCover } from "@/components/events/EventCover";
import { useAdminEvents } from "@/hooks/use-events";
import { supabase } from "@/integrations/supabase/client";
import { formatBRL, formatDateTimeSP } from "@/lib/format";
import {
  EVENT_IMAGE_RECOMMENDED_HEIGHT,
  EVENT_IMAGE_RECOMMENDED_WIDTH,
  adminEventsKey,
  eventsKey,
  isValidEventImage,
  uploadEventImage,
  type Event,
} from "@/lib/events";

function toCents(value: string): number {
  const parsed = Number(value.replace(/\./g, "").replace(",", "."));
  return Math.round((Number.isFinite(parsed) ? parsed : 0) * 100);
}

function fromCents(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

function toLocalInput(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function AdminEvents() {
  const queryClient = useQueryClient();
  const events = useAdminEvents(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Event | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [price, setPrice] = useState("0,00");
  const [coverPath, setCoverPath] = useState("");
  const [active, setActive] = useState(true);

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: adminEventsKey });
    queryClient.invalidateQueries({ queryKey: eventsKey });
  }

  function openNew() {
    setEditing(null);
    setTitle("");
    setDescription("");
    setLocation("");
    setStartsAt("");
    setPrice("0,00");
    setCoverPath("");
    setActive(true);
    setOpen(true);
  }

  function openEdit(event: Event) {
    setEditing(event);
    setTitle(event.title);
    setDescription(event.description || "");
    setLocation(event.location || "");
    setStartsAt(toLocalInput(event.starts_at));
    setPrice(fromCents(event.price_cents));
    setCoverPath(event.cover_url || "");
    setActive(event.active);
    setOpen(true);
  }

  async function onUpload(file: File) {
    const problem = isValidEventImage(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    setUploading(true);
    try {
      const path = await uploadEventImage(file);
      setCoverPath(path);
      toast.success("Imagem enviada.");
    } catch {
      toast.error("Falha no upload da imagem. Verifique o bucket 'capas' e as permissões.");
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    if (!title.trim()) {
      toast.error("Informe o título do evento.");
      return;
    }
    if (!startsAt) {
      toast.error("Informe a data e o horário do evento.");
      return;
    }
    setSaving(true);
    const payload = {
      title: title.trim(),
      description,
      location: location.trim(),
      starts_at: new Date(startsAt).toISOString(),
      price_cents: toCents(price),
      cover_url: coverPath.trim() || null,
      active,
    };
    const query = editing
      ? supabase.from("events").update(payload).eq("id", editing.id)
      : supabase.from("events").insert(payload);
    const { error } = await query;
    setSaving(false);
    if (error) {
      toast.error("Erro ao salvar evento. Verifique se a tabela 'events' existe.");
      return;
    }
    toast.success(editing ? "Evento atualizado." : "Evento criado.");
    setOpen(false);
    invalidate();
  }

  async function remove(event: Event) {
    if (!confirm(`Excluir o evento "${event.title}"?`)) return;
    const { error } = await supabase.from("events").delete().eq("id", event.id);
    if (error) {
      toast.error("Não foi possível excluir o evento.");
      return;
    }
    toast.success("Evento excluído.");
    invalidate();
  }

  async function toggleActive(event: Event) {
    const { error } = await supabase
      .from("events")
      .update({ active: !event.active })
      .eq("id", event.id);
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
          <h2 className="text-xl font-semibold">Eventos</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Cadastre eventos com imagem, descrição, data, horário e preço do ingresso. A compra é
            feita pelo Mercado Pago.
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="size-4" /> Novo evento
        </Button>
      </div>

      {events.isLoading && <Skeleton className="mt-4 h-40 w-full rounded-2xl" />}
      {events.isError && (
        <p className="mt-4 text-sm text-destructive">
          Não foi possível carregar eventos (a tabela 'events' pode não existir).
        </p>
      )}

      {events.data && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {events.data.length === 0 && (
            <p className="text-muted-foreground">Nenhum evento cadastrado.</p>
          )}
          {events.data.map((event) => (
            <div key={event.id} className="flex gap-4 rounded-2xl border border-border bg-card p-4">
              <div className="size-24 shrink-0 overflow-hidden rounded-xl bg-surface-raised">
                <EventCover
                  value={event.cover_url}
                  alt={event.title}
                  className="h-full w-full object-cover"
                  fallback={
                    <div className="flex h-full items-center justify-center text-muted-foreground">
                      <ImageIcon className="size-7" />
                    </div>
                  }
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={event.active ? "default" : "secondary"}>
                    {event.active ? "Publicado" : "Rascunho"}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatDateTimeSP(event.starts_at)}
                  </span>
                </div>
                <p className="mt-1 truncate font-semibold">{event.title}</p>
                <p className="text-sm text-muted-foreground">
                  {event.price_cents > 0 ? formatBRL(event.price_cents) : "Gratuito"}
                  {event.location ? ` • ${event.location}` : ""}
                </p>
                <div className="mt-2 flex flex-wrap gap-1">
                  <Button size="sm" variant="outline" onClick={() => openEdit(event)}>
                    <Pencil className="size-4" /> Editar
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => toggleActive(event)}>
                    {event.active ? "Despublicar" : "Publicar"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(event)}>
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
            <DialogTitle>{editing ? "Editar evento" : "Novo evento"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label>Título</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label>Descrição</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
              />
            </div>
            <div>
              <Label>Data e hora</Label>
              <Input
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </div>
            <div>
              <Label>Preço do ingresso (R$)</Label>
              <Input
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="97,00"
                inputMode="decimal"
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Local (opcional)</Label>
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ex.: São Paulo — SP ou Online"
              />
            </div>

            <div className="sm:col-span-2 space-y-2 rounded-xl border border-border p-3">
              <Label>Imagem do evento</Label>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="aspect-[1600/838] w-full max-w-xs overflow-hidden rounded-xl bg-surface-raised">
                  <EventCover
                    value={coverPath}
                    alt="Prévia do evento"
                    className="h-full w-full object-cover"
                    fallback={
                      <div className="flex h-full items-center justify-center text-muted-foreground">
                        <CalendarDays className="size-8" />
                      </div>
                    }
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
                    accept="image/jpeg,image/png,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void onUpload(file);
                      e.target.value = "";
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    Formatos: JPEG, GIF ou PNG. Tamanho máximo: 2 MB.
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Dimensão recomendada: {EVENT_IMAGE_RECOMMENDED_WIDTH} ×{" "}
                    {EVENT_IMAGE_RECOMMENDED_HEIGHT} pixels.
                  </p>
                </div>
              </div>
            </div>

            <div className="sm:col-span-2 flex items-center gap-2">
              <Switch checked={active} onCheckedChange={setActive} />
              <Label>Publicado (visível na aba Eventos)</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={() => void save()} disabled={saving || uploading}>
              {saving ? "Salvando..." : "Salvar evento"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
