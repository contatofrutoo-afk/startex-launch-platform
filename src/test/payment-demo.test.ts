import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { demoAdapter, getPaymentAdapter, isDemoMode, mercadopagoAdapter } from "@/lib/payments";
import { syncMercadoPagoPrices } from "@/lib/mercadopago-sync";
import { supabase as demoSupabase } from "@/integrations/supabase/demo-client";

const { invokeMock } = vi.hoisted(() => ({
  invokeMock: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: invokeMock } },
}));

const DEMO_STUDENT_ID = "22222222-2222-4222-8222-222222222222";
const DEMO_ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const CHECKOUT_REQUEST = {
  kind: "subscription",
  successUrl: "/sucesso",
  cancelUrl: "/cancelar",
} as const;

type SubscriptionSnapshot = {
  status: string;
  current_period_end: string | null;
};

async function setSubscription(status: string, currentPeriodEnd: string | null): Promise<void> {
  await demoSupabase
    .from("subscriptions")
    .update({ status, current_period_end: currentPeriodEnd, acesso_manual: false })
    .eq("user_id", DEMO_STUDENT_ID);
}

async function hasAccess(userId: string = DEMO_STUDENT_ID): Promise<boolean> {
  const { data, error } = await demoSupabase.rpc("has_active_access", { _user_id: userId });
  if (error) throw error;
  return data === true;
}

describe("pagamentos no modo demo", () => {
  let subscriptionBefore: SubscriptionSnapshot | null = null;

  beforeEach(async () => {
    vi.stubEnv("MODE", "demo");
    invokeMock.mockReset();
    const { data, error } = await demoSupabase
      .from("subscriptions")
      .select("status,current_period_end")
      .eq("user_id", DEMO_STUDENT_ID)
      .single();
    if (error) throw error;
    subscriptionBefore = {
      status: typeof data?.status === "string" ? data.status : "inactive",
      current_period_end:
        typeof data?.current_period_end === "string" ? data.current_period_end : null,
    };
  });

  afterEach(async () => {
    if (subscriptionBefore) {
      await demoSupabase
        .from("subscriptions")
        .update(subscriptionBefore)
        .eq("user_id", DEMO_STUDENT_ID);
    }
    vi.unstubAllEnvs();
    invokeMock.mockReset();
  });

  it("usa functions.invoke no checkout demo e mapeia URL e erro", async () => {
    expect(isDemoMode()).toBe(true);
    const adapter = getPaymentAdapter();
    expect(adapter.provider).toBe("mercadopago");

    invokeMock.mockResolvedValueOnce({ data: { url: "/checkout-demo" }, error: null });
    await expect(adapter.createCheckout(CHECKOUT_REQUEST)).resolves.toEqual({
      url: "/checkout-demo",
    });
    expect(invokeMock).toHaveBeenCalledWith("mercadopago-checkout", {
      body: CHECKOUT_REQUEST,
    });

    invokeMock.mockResolvedValueOnce({ data: null, error: new Error("Falha no demo") });
    await expect(adapter.createCheckout(CHECKOUT_REQUEST)).resolves.toEqual({
      unavailable: true,
      message: "Falha no demo",
    });
  });

  it("usa functions.invoke no portal do cliente demo", async () => {
    invokeMock.mockResolvedValueOnce({ data: { url: "/minha-conta" }, error: null });
    await expect(getPaymentAdapter().openCustomerPortal?.("/minha-conta")).resolves.toEqual({
      url: "/minha-conta",
    });
    expect(invokeMock).toHaveBeenCalledWith("customer-portal", {
      body: { returnUrl: "/minha-conta" },
    });
  });

  it("lê o modo em tempo de chamada", () => {
    expect(getPaymentAdapter()).toBe(demoAdapter);
    vi.stubEnv("MODE", "production");
    expect(getPaymentAdapter()).toBe(mercadopagoAdapter);
  });

  it("usa functions.invoke na sincronização de preços demo", async () => {
    invokeMock.mockResolvedValueOnce({
      data: { ok: true, products: 2, subscription: true, planId: "demo_plan" },
      error: null,
    });
    await expect(syncMercadoPagoPrices({ kind: "all" })).resolves.toEqual({
      ok: true,
      products: 2,
      subscription: true,
      planId: "demo_plan",
    });
    expect(invokeMock).toHaveBeenCalledWith("mercadopago-sync-price", {
      body: { kind: "all" },
    });
  });

  it("mapeia erro da sincronização demo", async () => {
    invokeMock.mockResolvedValueOnce({ data: null, error: new Error("Sync indisponível") });
    await expect(syncMercadoPagoPrices({ kind: "subscription" })).rejects.toThrow(
      "Sync indisponível",
    );
  });

  it("nega acesso a assinatura active vencida", async () => {
    await setSubscription("active", new Date(Date.now() - 86_400_000).toISOString());
    await expect(hasAccess()).resolves.toBe(false);
  });

  it("permite acesso a trialing dentro do período", async () => {
    await setSubscription("trialing", new Date(Date.now() + 86_400_000).toISOString());
    await expect(hasAccess()).resolves.toBe(true);
  });

  it("nega trialing vencido e permite active sem data de fim", async () => {
    await setSubscription("trialing", new Date(Date.now() - 86_400_000).toISOString());
    await expect(hasAccess()).resolves.toBe(false);
    await setSubscription("active", null);
    await expect(hasAccess()).resolves.toBe(true);
  });

  it("mantém o acesso do admin", async () => {
    await setSubscription("inactive", new Date(Date.now() - 86_400_000).toISOString());
    await expect(hasAccess(DEMO_ADMIN_ID)).resolves.toBe(true);
  });
});
