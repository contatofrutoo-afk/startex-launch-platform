import { supabase } from "@/integrations/supabase/client";

export type Banner = {
  id: string;
  title: string;
  description: string;
  image_url: string;
  link_url: string | null;
  active: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
};

export const bannersKey = ["banners", "active"] as const;
export const adminBannersKey = ["admin", "banners"] as const;

export const BANNER_IMAGE_BUCKET = "capas";
export const BANNER_IMAGE_TYPES = ["image/jpeg", "image/png"];
export const MAX_BANNER_IMAGE_BYTES = 2 * 1024 * 1024;
export const BANNER_RECOMMENDED_WIDTH = 600;
export const BANNER_RECOMMENDED_HEIGHT = 400;

export function isValidBannerImage(file: File): string | null {
  if (!BANNER_IMAGE_TYPES.includes(file.type)) {
    return "Formato inválido. Envie uma imagem JPG ou PNG.";
  }
  if (file.size > MAX_BANNER_IMAGE_BYTES) {
    return "A imagem deve ter no máximo 2 MB.";
  }
  return null;
}

export function bannerImageObjectPath(file: File): string {
  const ext = file.name.split(".").pop()?.toLowerCase();
  const safeExt = ext && /^jpe?g$/.test(ext) ? ext : "jpg";
  const base = file.name
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `banners/${Date.now()}-${base || "banner"}.${safeExt}`;
}

export async function uploadBannerImage(file: File): Promise<string> {
  const path = bannerImageObjectPath(file);
  const { data, error } = await supabase.storage
    .from(BANNER_IMAGE_BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type, cacheControl: "3600" });
  if (error || !data) throw error ?? new Error("Falha no envio da imagem.");
  return data.path;
}

export async function fetchBanners(): Promise<Banner[]> {
  const { data, error } = await supabase
    .from("banners")
    .select("*")
    .eq("active", true)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Banner[];
}

export async function fetchAdminBanners(): Promise<Banner[]> {
  const { data, error } = await supabase
    .from("banners")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Banner[];
}
