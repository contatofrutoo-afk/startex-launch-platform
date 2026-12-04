import { syncMercadoPago, type MercadoPagoSyncResult } from "@/lib/mercadopago.functions";
import { isDemoMode } from "@/lib/payments";

export type MercadoPagoSyncKind = "product" | "subscription" | "all";
export type { MercadoPagoSyncResult };

type SyncFunctionData = {
  ok?: unknown;
  products?: unknown;
  subscription?: unknown;
  planId?: unknown;
  error?: unknown;
};

function invocationError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return fallback;
}

function toSyncResult(data: SyncFunctionData | null): MercadoPagoSyncResult {
  const result: MercadoPagoSyncResult = {
    ok: data?.ok === true,
    products: typeof data?.products === "number" ? data.products : 0,
    subscription: data?.subscription === true,
  };
  if (typeof data?.planId === "string" || data?.planId === null) result.planId = data.planId;
  if (typeof data?.error === "string") result.error = data.error;
  return result;
}

export async function syncMercadoPagoPrices(
  input: { kind: MercadoPagoSyncKind; productId?: string } = { kind: "all" },
): Promise<MercadoPagoSyncResult> {
  if (isDemoMode()) {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data, error } = await supabase.functions.invoke<SyncFunctionData>(
      "mercadopago-sync-price",
      { body: input },
    );
    if (error) throw new Error(invocationError(error, "A sincronização não foi concluída."));
    const result = toSyncResult(data);
    if (!result.ok) throw new Error(result.error ?? "A sincronização não foi concluída.");
    return result;
  }
  const result = await syncMercadoPago({ data: input });
  if (!result.ok) throw new Error(result.error ?? "A sincronização não foi concluída.");
  return result;
}
