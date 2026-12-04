import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { resolveStorageUrl } from "@/lib/storage";
import type { Tables } from "@/integrations/supabase/types";

export type Lesson = Tables<"lessons">;
export type Track = Tables<"tracks">;
export type Progress = Tables<"lesson_progress">;

export type TrackWithLessons = Track & { lessons: Lesson[] };

function useCatalogUser() {
  return useQuery({
    queryKey: ["catalog-user"],
    queryFn: async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw new Error(`Falha ao identificar o usuário: ${error.message}`);
      return data.user;
    },
    staleTime: 60_000,
  });
}

export function useCatalog() {
  const userQuery = useCatalogUser();
  const userId = userQuery.data?.id ?? "";
  return useQuery({
    queryKey: ["catalog", userId],
    enabled: userQuery.data !== undefined,
    queryFn: async () => {
      const [tracksRes, lessonsRes, progressRes] = await Promise.all([
        supabase.from("tracks").select("*").eq("published", true).order("position"),
        supabase.from("lessons").select("*").eq("published", true).order("position"),
        supabase.from("lesson_progress").select("*").eq("user_id", userId),
      ]);
      if (tracksRes.error) throw tracksRes.error;
      if (lessonsRes.error) throw lessonsRes.error;
      if (progressRes.error) throw progressRes.error;

      const lessons = await Promise.all(
        lessonsRes.data.map(async (l) => ({
          ...l,
          thumbnail_url: await resolveStorageUrl(l.thumbnail_url),
        })),
      );
      const tracks: TrackWithLessons[] = (
        await Promise.all(
          tracksRes.data.map(async (t) => ({
            ...t,
            cover_url: await resolveStorageUrl(t.cover_url),
            lessons: lessons.filter((l) => l.track_id === t.id),
          })),
        )
      ).filter((t) => t.lessons.length > 0);
      const progress = new Map(progressRes.data.map((p) => [p.lesson_id, p]));
      return { tracks, lessons, progress };
    },
  });
}

export function progressPercent(p: Progress | undefined): number {
  if (!p) return 0;
  return p.completed ? 100 : p.progress_percent;
}
