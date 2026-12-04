import { useQuery } from "@tanstack/react-query";
import { adminEventsKey, eventsKey, fetchAdminEvents, fetchEvents } from "@/lib/events";

export function useEvents() {
  return useQuery({
    queryKey: eventsKey,
    queryFn: fetchEvents,
    staleTime: 30_000,
  });
}

export function useAdminEvents(enabled: boolean) {
  return useQuery({
    queryKey: adminEventsKey,
    queryFn: fetchAdminEvents,
    enabled,
    staleTime: 30_000,
  });
}
