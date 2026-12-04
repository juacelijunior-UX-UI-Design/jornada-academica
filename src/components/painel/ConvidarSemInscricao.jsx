import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Loader2, Mail, MailPlus, TriangleAlert, X } from "lucide-react";
import { convidarSemInscricao } from "@/lib/fn-equipe";

// Convite por e-mail para quem criou conta e não se inscreveu: leva direto à inscrição de participante.
export default function ConvidarSemInscricao({ total = 0 }) {
  const convidar = useServerFn(convidarSemInscricao);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [resultado, setResultado] = useState(null);

  async function enviar() {
    if (enviando || !total) return;
    if (!window.confirm(`Enviar o convite por e-mail para ${total} pessoa(s) sem inscrição?`)) return;
    setErro("");
    setEnviando(true);
    try {
      const res = await convidar();
      if (!res?.ok) setErro(res?.erro || "Não foi possível enviar.");
      else setResultado(res);
    } catch {
      setErro("Não foi possível enviar. Verifique a internet e tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  const falhas = resultado?.resultado?.filter((r) => !r.enviado) || [];

  return (
    <div className="mt-4 rounded-xl border-2 border-amarelo bg-[#fff8db] p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-amarelo text-navy">
          <MailPlus className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <strong className="block font-heading text-[1rem] font-extrabold text-navy">
            Chamar de volta para a inscrição de participante
          </strong>
          <p className="m-0 text-[0.88rem] leading-snug text-tinta">
            Envia um e-mail para quem criou conta e não se inscreveu, com o botão <strong>“Fazer minha inscrição”</strong>{" "}
            (leva direto à inscrição de participante) e o prazo de <strong>09/12, às 08:00</strong>.
          </p>
        </div>
        {!resultado && (
          <button
            type="button"
            onClick={enviar}
            disabled={enviando || !total}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-navy px-4 font-semibold text-white hover:bg-royal disabled:opacity-60 sm:w-auto"
          >
            {enviando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Mail className="h-4 w-4" aria-hidden="true" />}
            {enviando ? "Enviando os e-mails…" : `Enviar convite para ${total}`}
          </button>
        )}
      </div>

      {resultado && (
        <div className={`jr-alerta mt-3 ${falhas.length ? "jr-alerta-erro" : "jr-alerta-sucesso"}`} role="status">
          {falhas.length ? (
            <TriangleAlert className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />
          )}
          <div>
            Convite enviado para <strong>{resultado.enviados}</strong> de <strong>{resultado.total}</strong> pessoa(s).
            {falhas.length > 0 && (
              <ul className="m-0 mt-1 list-none p-0 text-[0.85rem]">
                {falhas.map((f) => (
                  <li key={f.email} className="flex items-center gap-1">
                    <X className="h-3.5 w-3.5 flex-none" aria-hidden="true" /> {f.email}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
      {erro && (
        <p className="jr-erro mt-2" role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}
