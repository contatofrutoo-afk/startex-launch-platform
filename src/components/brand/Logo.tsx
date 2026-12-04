import icon from "@/assets/ousados-logo-icon.png.asset.json";
import { cn } from "@/lib/utils";

function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "font-display font-extrabold lowercase leading-none tracking-tight text-foreground",
        className,
      )}
    >
      ousados<span className="text-primary">.</span>
    </span>
  );
}

export function Logo({
  variant = "horizontal",
  className,
}: {
  variant?: "horizontal" | "stacked";
  className?: string;
}) {
  if (variant === "stacked") {
    return (
      <span
        role="img"
        aria-label="Ousados — Comunidade de Empreendedores"
        className={cn("inline-flex w-48 flex-col items-center gap-3", className)}
      >
        <img src={icon.url} alt="" width={274} height={314} className="h-20 w-auto" />
        <Wordmark className="text-4xl" />
        <span className="text-[0.6rem] font-medium uppercase tracking-[0.3em] text-foreground/80">
          Comunidade de Empreendedores
        </span>
      </span>
    );
  }
  return (
    <span
      role="img"
      aria-label="Ousados — Comunidade de Empreendedores"
      className={cn("inline-flex h-9 items-center gap-2", className)}
    >
      <img src={icon.url} alt="" width={274} height={314} className="h-full w-auto" />
      <Wordmark className="text-2xl" />
    </span>
  );
}
