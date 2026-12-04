import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/app/AppShell";

const MESTRRA_URL = "https://mestrra.lovable.app/";

export const Route = createFileRoute("/_authenticated/mestrra")({
  head: () => ({
    meta: [
      { title: "Mestrra — Ousados" },
      { name: "description", content: "Ferramenta Mestrra integrada à plataforma Ousados." },
      { property: "og:title", content: "Mestrra — Ousados" },
      {
        property: "og:description",
        content: "Ferramenta Mestrra integrada à plataforma Ousados.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MestrraPage,
});

function MestrraPage() {
  return (
    <PageContainer>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">Mestrra</h1>
          <p className="mt-2 text-muted-foreground">
            Ferramenta integrada à plataforma para potencializar seus resultados.
          </p>
        </div>
        <Button asChild variant="outline">
          <a href={MESTRRA_URL} target="_blank" rel="noreferrer">
            Abrir em nova aba <ExternalLink className="size-4" />
          </a>
        </Button>
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-card">
        <iframe
          src={MESTRRA_URL}
          title="Mestrra"
          className="h-[calc(100vh-13rem)] min-h-[500px] w-full"
          allow="clipboard-write; microphone; camera"
          loading="lazy"
        />
      </div>
    </PageContainer>
  );
}
