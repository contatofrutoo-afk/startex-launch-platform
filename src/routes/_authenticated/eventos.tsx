import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  CalendarDays,
  Clock,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  Ticket,
  TicketCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { PageContainer } from "@/components/app/AppShell";
import { EventCover } from "@/components/events/EventCover";
import { useEvents } from "@/hooks/use-events";
import { useEventCheckout } from "@/hooks/use-event-checkout";
import { formatBRL, formatDateTimeSP, TIME_ZONE } from "@/lib/format";
import { isPastEvent, type Event } from "@/lib/events";

export const Route = createFileRoute("/_authenticated/eventos")({
  head: () => ({
    meta: [
      { title: "Eventos — Startex" },
      {
        name: "description",
        content:
          "Confira a agenda de eventos, workshops e encontros da Startex e garanta seu ingresso.",
      },
      { property: "og:title", content: "Eventos — Startex" },
      {
        property: "og:description",
        content: "Agenda de eventos Startex com inscrição e ingresso online.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EventsPage,
});

function eventMonth(iso: string): string {
  return new Date(iso)
    .toLocaleDateString("pt-BR", { timeZone: TIME_ZONE, month: "short" })
    .replace(".", "")
    .toUpperCase();
}

function eventDay(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: TIME_ZONE, day: "2-digit" });
}

function EventCard({ event, past }: { event: Event; past: boolean }) {
  const { buyTicket, loadingId } = useEventCheckout();
  const loading = loadingId === event.id;
  const free = event.price_cents <= 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card transition-colors hover:border-primary/50">
      <div className="relative aspect-[16/9] overflow-hidden bg-surface-raised">
        <EventCover
          value={event.cover_url}
          alt={event.title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          fallback={
            <div className="flex h-full items-center justify-center text-muted-foreground">
              <CalendarDays className="size-12" />
            </div>
          }
        />
        <div className="absolute left-3 top-3 flex flex-col items-center rounded-xl bg-background/95 px-3 py-2 text-center shadow-sm backdrop-blur">
          <span className="text-xl font-bold leading-none text-primary">
            {eventDay(event.starts_at)}
          </span>
          <span className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {eventMonth(event.starts_at)}
          </span>
        </div>
        {past ? (
          <Badge variant="secondary" className="absolute right-3 top-3">
            Encerrado
          </Badge>
        ) : free ? (
          <Badge variant="default" className="absolute right-3 top-3">
            Gratuito
          </Badge>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-display text-lg font-semibold leading-snug">{event.title}</h3>
        <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{event.description}</p>

        <div className="mt-3 space-y-1.5 text-sm text-muted-foreground">
          <p className="flex items-center gap-2">
            <Clock className="size-4 text-primary" /> {formatDateTimeSP(event.starts_at)}
          </p>
          {event.location && (
            <p className="flex items-center gap-2">
              <MapPin className="size-4 text-primary" /> {event.location}
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
          <span className="text-lg font-bold">
            {free ? "Gratuito" : formatBRL(event.price_cents)}
          </span>
          <Button
            variant={past ? "outline" : "hero"}
            disabled={past || loading}
            onClick={() => void buyTicket(event.id)}
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : past ? (
              <TicketCheck className="size-4" />
            ) : (
              <Ticket className="size-4" />
            )}
            {past ? "Encerrado" : loading ? "Abrindo..." : "Adquirir ingresso"}
          </Button>
        </div>
      </div>
    </article>
  );
}

function EventsPage() {
  const events = useEvents();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("ingresso") === "ok") {
      toast.success("Compra iniciada! A confirmação do ingresso chega pelo Mercado Pago.");
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const { upcoming, previous } = useMemo(() => {
    const now = Date.now();
    const term = query.trim().toLowerCase();
    const list = (events.data ?? []).filter((event) => {
      if (!term) return true;
      return [event.title, event.description, event.location]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
    return {
      upcoming: list
        .filter((event) => !isPastEvent(event, now))
        .sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at)),
      previous: list
        .filter((event) => isPastEvent(event, now))
        .sort((a, b) => +new Date(b.starts_at) - +new Date(a.starts_at)),
    };
  }, [events.data, query]);

  return (
    <PageContainer>
      <section className="relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#123a6b_0%,#0e2748_45%,#6d4b12_100%)] p-6 text-white shadow-xl sm:p-8">
        <div className="absolute -right-12 -top-12 size-52 rounded-full bg-white/10" />
        <div className="absolute -bottom-20 left-16 size-60 rounded-full bg-[#d4af37]/10" />
        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide backdrop-blur">
            <Sparkles className="size-3.5" /> Agenda Startex
          </span>
          <h1 className="mt-4 font-display text-3xl font-bold sm:text-4xl">
            Eventos, workshops e encontros
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-white/85 sm:text-base">
            Descubra os próximos eventos da Startex e garanta seu ingresso em poucos cliques. O
            pagamento é feito com segurança pelo Mercado Pago.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-white/80">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-4" /> {upcoming.length} eventos próximos
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Ticket className="size-4" /> Ingresso online
            </span>
          </div>
        </div>
      </section>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar eventos por nome, local..."
            aria-label="Buscar eventos"
            className="pl-9"
          />
        </div>
      </div>

      {events.isLoading && (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-[26rem] rounded-2xl" />
          ))}
        </div>
      )}

      {events.isError && (
        <div className="mt-8 rounded-xl border border-destructive/40 bg-card p-5 text-sm">
          Não foi possível carregar os eventos.{" "}
          {String(events.error?.message ?? "").includes("events")
            ? "A tabela de eventos ainda não foi criada no banco (solicite no Lovable)."
            : "Tente novamente."}
        </div>
      )}

      {events.data && (
        <div className="mt-8 space-y-10">
          <section>
            <h2 className="text-xl font-semibold">Próximos eventos</h2>
            {upcoming.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
                <CalendarDays className="mx-auto size-9 text-muted-foreground" />
                <p className="mt-3 font-semibold">
                  {query ? "Nenhum evento encontrado" : "Nenhum evento agendado no momento"}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {query ? "Tente outro termo de busca." : "Volte em breve para novidades."}
                </p>
              </div>
            ) : (
              <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {upcoming.map((event) => (
                  <EventCard key={event.id} event={event} past={false} />
                ))}
              </div>
            )}
          </section>

          {previous.length > 0 && (
            <section>
              <h2 className="text-xl font-semibold">Eventos encerrados</h2>
              <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {previous.map((event) => (
                  <EventCard key={event.id} event={event} past />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </PageContainer>
  );
}
