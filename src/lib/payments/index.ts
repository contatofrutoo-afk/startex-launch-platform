import { createMercadoPagoCheckout } from "@/lib/mercadopago.functions";

export type PaymentProvider = "stripe" | "mercadopago" | "manual" | "pix_future";

export type CheckoutKind = "subscription" | "product" | "event";

export interface CheckoutRequest {
  kind: CheckoutKind;
  productId?: string;
  eventId?: string;
  successUrl: string;
  cancelUrl: string;
}

export interface PaymentAdapter {
  provider: PaymentProvider;
  createCheckout(
    req: CheckoutRequest,
  ): Promise<{ url: string } | { unavailable: true; message: string }>;
  openCustomerPortal?(
    returnUrl: string,
  ): Promise<{ url: string } | { unavailable: true; message: string }>;
}

export const STRIPE_PRICE_SUBSCRIPTION_BRL_297 = "price_startex_297_brl_monthly";

export function isDemoMode(): boolean {
  return import.meta.env.MODE === "demo";
}

export function paymentsConfigured(): boolean {
  return import.meta.env.MODE === "demo" || Boolean(import.meta.env["VITE_STRIPE_PUBLISHABLE_KEY"]);
}

export const stripeAdapter: PaymentAdapter = {
  provider: "stripe",
  async createCheckout(req) {
    if (!paymentsConfigured()) {
      return {
        unavailable: true,
        message:
          "Pagamentos online em configuração (Stripe modo teste). Fale com a equipe para liberação manual.",
      };
    }
    const { supabase } = await import("@/integrations/supabase/client");
    const { data, error } = await supabase.functions.invoke("create-checkout", { body: req });
    if (error || !data?.url)
      return {
        unavailable: true,
        message: "Não foi possível iniciar o checkout. Tente novamente.",
      };
    return { url: data.url as string };
  },
  async openCustomerPortal(returnUrl) {
    if (!paymentsConfigured())
      return { unavailable: true, message: "Portal do cliente indisponível no momento." };
    const { supabase } = await import("@/integrations/supabase/client");
    const { data, error } = await supabase.functions.invoke("customer-portal", {
      body: { returnUrl },
    });
    if (error || !data?.url)
      return { unavailable: true, message: "Não foi possível abrir o portal." };
    return { url: data.url as string };
  },
};

export const mercadopagoAdapter: PaymentAdapter = {
  provider: "mercadopago",
  async createCheckout(req) {
    const res = await createMercadoPagoCheckout({ data: req });
    if ("url" in res) return { url: res.url };
    return { unavailable: true, message: res.error };
  },
  async openCustomerPortal() {
    return {
      unavailable: true,
      message: "Para alterar ou cancelar sua assinatura, fale com a equipe Ousados.",
    };
  },
};

type InvocationUrlData = { url?: unknown };

function invocationError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return fallback;
}

function invocationUrl(data: InvocationUrlData | null): string | null {
  const url = data?.url;
  return typeof url === "string" && url ? url : null;
}

export const demoAdapter: PaymentAdapter = {
  provider: "mercadopago",
  async createCheckout(req) {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data, error } = await supabase.functions.invoke<InvocationUrlData>(
      "mercadopago-checkout",
      { body: req },
    );
    if (error)
      return {
        unavailable: true,
        message: invocationError(error, "Não foi possível iniciar o checkout."),
      };
    const url = invocationUrl(data);
    if (!url) return { unavailable: true, message: "Não foi possível iniciar o checkout." };
    return { url };
  },
  async openCustomerPortal(returnUrl) {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data, error } = await supabase.functions.invoke<InvocationUrlData>("customer-portal", {
      body: { returnUrl },
    });
    if (error)
      return {
        unavailable: true,
        message: invocationError(error, "Não foi possível abrir o portal."),
      };
    const url = invocationUrl(data);
    if (!url) return { unavailable: true, message: "Não foi possível abrir o portal." };
    return { url };
  },
};

export function getPaymentAdapter(): PaymentAdapter {
  return isDemoMode() ? demoAdapter : mercadopagoAdapter;
}
