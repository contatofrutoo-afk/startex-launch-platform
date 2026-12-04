import { useCallback, useState } from "react";
import { toast } from "sonner";
import { getPaymentAdapter } from "@/lib/payments";

export function useEventCheckout() {
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const buyTicket = useCallback(async (eventId: string) => {
    setLoadingId(eventId);
    setMessage(null);
    try {
      const adapter = getPaymentAdapter();
      const res = await adapter.createCheckout({
        kind: "event",
        eventId,
        successUrl: `${window.location.origin}/eventos?ingresso=ok`,
        cancelUrl: `${window.location.origin}/eventos`,
      });
      if ("unavailable" in res) {
        setMessage(res.message);
        toast.error(res.message);
      } else {
        window.location.href = res.url;
      }
    } catch {
      toast.error("Não foi possível iniciar o pagamento do ingresso.");
    } finally {
      setLoadingId(null);
    }
  }, []);

  return { buyTicket, loadingId, message };
}
