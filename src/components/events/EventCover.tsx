import { useEffect, useState, type ReactNode } from "react";
import { resolveStorageUrl } from "@/lib/storage";

type EventCoverProps = {
  value: string | null | undefined;
  alt?: string;
  className?: string;
  fallback?: ReactNode;
};

export function EventCover({ value, alt = "", className, fallback = null }: EventCoverProps) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setSrc(null);
    void resolveStorageUrl(value, "capas").then((url) => {
      if (active) setSrc(url);
    });
    return () => {
      active = false;
    };
  }, [value]);

  if (!src) return <>{fallback}</>;
  return <img src={src} alt={alt} className={className} loading="lazy" />;
}
