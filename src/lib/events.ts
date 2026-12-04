import { supabase } from "@/integrations/supabase/client";

export type Event = {
  id: string;
  title: string;
  description: string;
  location: string;
  starts_at: string;
  price_cents: number;
  cover_url: string | null;
  active: boolean;
  created_at?: string;
  updated_at?: string;
};

export const eventsKey = ["events", "active"] as const;
export const adminEventsKey = ["admin", "events"] as const;

export const EVENT_IMAGE_BUCKET = "capas";
export const EVENT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif"];
export const MAX_EVENT_IMAGE_BYTES = 2 * 1024 * 1024;
export const EVENT_IMAGE_RECOMMENDED_WIDTH = 1600;
export const EVENT_IMAGE_RECOMMENDED_HEIGHT = 838;

export function isValidEventImage(file: File): string | null {
  if (!EVENT_IMAGE_TYPES.includes(file.type)) {
    return "Formato inválido. Envie uma imagem JPEG, PNG ou GIF.";
  }
  if (file.size > MAX_EVENT_IMAGE_BYTES) {
    return "A imagem deve ter no máximo 2 MB.";
  }
  return null;
}

export function isPastEvent(event: Pick<Event, "starts_at">, now = Date.now()): boolean {
  const time = new Date(event.starts_at).getTime();
  return Number.isFinite(time) && time < now;
}

export function eventImageObjectPath(file: File): string {
  const ext = file.name.split(".").pop()?.toLowerCase();
  const safeExt = ext && /^(jpe?g|png|gif)$/.test(ext) ? ext : "jpg";
  const base = file.name
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `eventos/${Date.now()}-${base || "evento"}.${safeExt}`;
}

export async function uploadEventImage(file: File): Promise<string> {
  const path = eventImageObjectPath(file);
  const { data, error } = await supabase.storage
    .from(EVENT_IMAGE_BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type, cacheControl: "3600" });
  if (error || !data) throw error ?? new Error("Falha no envio da imagem.");
  return data.path;
}

export async function fetchEvents(): Promise<Event[]> {
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("active", true)
    .order("starts_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Event[];
}

export async function fetchAdminEvents(): Promise<Event[]> {
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .order("starts_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Event[];
}
