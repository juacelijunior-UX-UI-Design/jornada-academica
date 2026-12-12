import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { enviarMeuIngresso } from "@/lib/fn-ingresso";

// Reenvio do ingresso para o e-mail da própria conta logada (nunca para um endereço digitado).
export default function EnviarIngressoEmail() {
  const enviar = useServerFn(enviarMeuIngresso);
  const [enviando, setEnviando] = useState(false);

  const enviarAgora = async () => {
    setEnviando(true);
    try {
      const r = await enviar({ data: {} });
      if (r?.ok) toast.success("Ingresso enviado para o e-mail da sua conta.");
      else toast.error(r?.erro || "Não foi possível enviar agora.");
    } catch {
      toast.error("Não foi possível enviar agora. Tente de novo em alguns minutos.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <button
      type="button"
      onClick={enviarAgora}
      disabled={enviando}
      className="jr-botao jr-botao-contorno mt-3 w-full"
    >
      {enviando ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <Mail className="h-4 w-4" aria-hidden="true" />
      )}
      {enviando ? "Enviando..." : "Enviar ingresso por e-mail"}
    </button>
  );
}