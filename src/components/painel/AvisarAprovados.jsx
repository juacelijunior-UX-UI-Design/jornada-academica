import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Instagram, Loader2, Mail, Send, TriangleAlert } from "lucide-react";
import { avisarAprovados } from "@/lib/fn-avisos";

// Comunicado aos trabalhos aprovados (datas e horários no Instagram). Envia em lotes, mostra o
// progresso e pode ser retomado: quem já recebeu não recebe de novo.
export default function AvisarAprovados({ className = "" }) {
  const chamar = useServerFn(avisarAprovados);
  const { data, refetch } = useQuery({ queryKey: ["aviso-aprovados"], queryFn: () => chamar({ data: { modo: "status" } }) });
  const [enviando, setEnviando] = useState(false);
  const [testando, setTestando] = useState(false);
  const [progresso, setProgresso] = useState(null);
  const [falhas, setFalhas] = useState([]);
  const [msg, setMsg] = useState(null);
  const parar = useRef(false);

  if (data && !data.ok) return null;
  const total = progresso?.total ?? data?.total ?? 0;
  const enviados = progresso?.enviados ?? data?.enviados ?? 0;
  const restantes = progresso?.restantes ?? data?.restantes ?? 0;
  const pct = total ? Math.round((enviados / total) * 100) : 0;

  async function teste() {
    setTestando(true);
    setMsg(null);
    try {
      const r = await chamar({ data: { modo: "teste" } });
      setMsg(r?.ok ? { tipo: "ok", texto: `E-mail de teste enviado para ${r.para}. Confira a caixa de entrada.` } : { tipo: "erro", texto: r?.erro || "Falhou." });
    } catch {
      setMsg({ tipo: "erro", texto: "Não foi possível enviar o teste." });
    } finally {
      setTestando(false);
    }
  }

  async function enviarTodos() {
    if (!restantes || enviando) return;
    if (!window.confirm(`Enviar o comunicado para ${restantes} trabalho(s) aprovado(s)?`)) return;
    parar.current = false;
    setEnviando(true);
    setMsg(null);
    setFalhas([]);
    try {
      for (;;) {
        const r = await chamar({ data: { modo: "lote" } });
        if (!r?.ok) {
          setMsg({ tipo: "erro", texto: r?.erro || "Falhou." });
          break;
        }
        setProgresso(r);
        if (r.falhas?.length) setFalhas((f) => [...f, ...r.falhas]);
        if (r.parou_por_erro) {
          setMsg({ tipo: "erro", texto: "O Gmail parou de aceitar os envios (provável limite diário). Tente “Continuar envio” mais tarde: quem já recebeu não recebe de novo." });
          break;
        }
        if (r.restantes <= 0 || r.enviados_lote === 0) {
          if (r.restantes <= 0) setMsg({ tipo: "ok", texto: "Comunicado enviado para todos os trabalhos aprovados." });
          break;
        }
        if (parar.current) break;
      }
    } catch {
      setMsg({ tipo: "erro", texto: "A conexão caiu. Clique em “Continuar envio”: quem já recebeu não recebe de novo." });
    } finally {
      setEnviando(false);
      refetch();
    }
  }

  return (
    <section className={`jr-card p-5 ${className}`}>
      <h2 className="flex items-center gap-2 font-heading text-[1.1rem] font-extrabold text-navy">
        <Instagram className="h-5 w-5 text-royal" aria-hidden="true" />
        Aviso aos trabalhos aprovados
      </h2>
      <p className="jr-legenda mt-1">
        E-mail formal informando que as datas e os horários das apresentações estão no Instagram da Jornada, e que cada apresentador leva os
        próprios equipamentos.
      </p>

      <div className="mt-3 rounded-xl bg-fundo px-3 py-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[0.85rem] font-semibold text-tinta-suave">Enviados</span>
          <strong className="font-heading text-[1.1rem] text-navy">
            {enviados}/{total}
          </strong>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#dfe5f3]">
          <div className="h-full rounded-full bg-[#1f9d55] transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button type="button" onClick={teste} disabled={testando || enviando} className="jr-botao jr-botao-contorno">
          {testando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Mail className="h-4 w-4" aria-hidden="true" />}
          Enviar teste para mim
        </button>
        {enviando ? (
          <button type="button" onClick={() => (parar.current = true)} className="jr-botao jr-botao-cta px-5 sm:ml-auto">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Enviando… ({enviados}/{total}) · Pausar
          </button>
        ) : (
          <button type="button" onClick={enviarTodos} disabled={!restantes} className="jr-botao jr-botao-cta px-5 sm:ml-auto">
            <Send className="h-4 w-4" aria-hidden="true" />
            {!restantes ? "Todos já receberam" : enviados ? `Continuar envio (${restantes})` : `Enviar para ${restantes} aprovados`}
          </button>
        )}
      </div>
      {enviando && <p className="jr-legenda mt-2">Mantenha esta página aberta até terminar (os e-mails saem aos poucos para não cair no spam).</p>}

      {msg && (
        <div className={`jr-alerta mt-3 ${msg.tipo === "ok" ? "jr-alerta-sucesso" : "jr-alerta-erro"}`} role="status">
          {msg.tipo === "ok" ? <CheckCircle2 className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" /> : <TriangleAlert className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />}
          <span>{msg.texto}</span>
        </div>
      )}
      {falhas.length > 0 && (
        <p className="mt-2 text-[0.82rem] text-tinta-suave">
          Não entregues ({falhas.length}): {falhas.slice(0, 12).join(", ")}
          {falhas.length > 12 ? "…" : ""}
        </p>
      )}
    </section>
  );
}
