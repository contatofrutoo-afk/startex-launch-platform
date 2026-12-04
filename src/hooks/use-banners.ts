import { useQuery } from "@tanstack/react-query";
import { adminBannersKey, bannersKey, fetchAdminBanners, fetchBanners } from "@/lib/banners";

export function useBanners() {
  return useQuery({
    queryKey: bannersKey,
    queryFn: fetchBanners,
    staleTime: 30_000,
  });
}

export function useAdminBanners(enabled: boolean) {
  return useQuery({
    queryKey: adminBannersKey,
    queryFn: fetchAdminBanners,
    enabled,
    staleTime: 30_000,
  });
}
