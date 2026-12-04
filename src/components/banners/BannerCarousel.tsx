import { useEffect, useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import { resolveStorageUrl } from "@/lib/storage";
import type { Banner } from "@/lib/banners";

export function BannerImage({
  value,
  alt,
  className,
}: {
  value: string;
  alt: string;
  className?: string;
}) {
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

  if (!src) {
    return (
      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
        <ImageIcon className="size-8" />
      </div>
    );
  }

  return <img src={src} alt={alt} className={className} loading="lazy" />;
}

export function BannerCarousel({ banners }: { banners: Banner[] }) {
  const [index, setIndex] = useState(0);
  const count = banners.length;

  useEffect(() => {
    setIndex((current) => (count === 0 ? 0 : Math.min(current, count - 1)));
  }, [count]);

  useEffect(() => {
    if (count <= 1) return;
    const interval = window.setInterval(() => {
      setIndex((current) => (current + 1) % count);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [count]);

  const banner = banners[index] ?? banners[0];
  if (!banner) return null;
  const media = (
    <div className="relative aspect-[3/2] w-full overflow-hidden rounded-2xl border border-border bg-surface-raised shadow-sm">
      <BannerImage
        value={banner.image_url}
        alt={banner.title || "Banner de divulgação"}
        className="h-full w-full object-cover"
      />
      {(banner.title || banner.description) && (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-3 sm:p-4">
          {banner.title && (
            <p className="font-display text-sm font-semibold text-white sm:text-base">
              {banner.title}
            </p>
          )}
          {banner.description && (
            <p className="mt-0.5 line-clamp-2 text-xs text-white/80">{banner.description}</p>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="w-full max-w-[600px]">
      {banner.link_url ? (
        <a
          href={banner.link_url}
          target={/^https?:\/\//i.test(banner.link_url) ? "_blank" : undefined}
          rel={/^https?:\/\//i.test(banner.link_url) ? "noreferrer noopener" : undefined}
          className="block transition-opacity hover:opacity-95"
        >
          {media}
        </a>
      ) : (
        media
      )}

      {count > 1 && (
        <div className="mt-2 flex items-center justify-center gap-1.5">
          {banners.map((item, dotIndex) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setIndex(dotIndex)}
              aria-label={`Ver banner ${dotIndex + 1}`}
              aria-current={dotIndex === index}
              className={`h-1.5 rounded-full transition-all ${
                dotIndex === index ? "w-5 bg-primary" : "w-1.5 bg-border hover:bg-muted-foreground"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
