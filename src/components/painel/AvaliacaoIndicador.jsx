import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, ChevronRight, ClipboardCheck, Clock, RefreshCw, ThumbsDown, ThumbsUp } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { resumoAvaliacao } from "@/lib/fn-equipe";

const num = (v) => Number(v || 0).toLocaleString("pt-BR");
const pct = (parte, total) => (total ? Math.round((parte / total) * 1000) / 10 : 0);
const hora = (iso) =>
  iso ? new Date(iso).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "";

// Barra empilhada: verde (aprovados) + vermelho (negados) sobre o total.
function Barra({ aprovados, negados, total, alta = "h-3" }) {
  return (
    <div className={`${alta} flex-1 overflow-hidden rounded-full bg-[#e3e8f4]`} aria-hidden="true">
      <div className="flex h-full">
        <div className="h-full bg-[#1f9d55] transition-[width] duration-500" style={{ width: `${pct(aprovados, total)}%` }} />
        <div className="h-full bg-[#e40822] transition-[width] duration-500" style={{ width: `${pct(negados, total)}%` }} />
      </div>
    </div>
  );
}

function Etiquetas({ aprovados, negados, aguardando }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-2 p-0 text-[0.85rem] font-semibold">
      <li className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f6ee] px-3 py-1 text-[#166b3b]">
        <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" /> {num(aprovados)} aprovados
      </li>
      <li className="inline-flex items-center gap-1.5 rounded-full bg-[#fdecee] px-3 py-1 text-[#a3122a]">
        <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" /> {num(negados)} recusados
      </li>
      <li className="inline-flex items-center gap-1.5 rounded-full bg-[#fff6d9] px-3 py-1 text-[#7a5800]">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {num(aguardando)} aguardando
      </li>
    </ul>
  );
}

// Indicador "X/Total trabalhos já avaliados". Atualiza sozinho a cada 15 s (e ao voltar para a aba),
// então cada avaliação feita pelos professores aparece aqui. Ao clicar, abre o detalhe por área.
export default function AvaliacaoIndicador({ inicial }) {
  const carregar = useServerFn(resumoAvaliacao);
  const [aberto, setAberto] = useState(false);
  const { data, isFetching, refetch } = useQuery({
    queryKey: ["resumo-avaliacao"],
    queryFn: () => carregar(),
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
  });

  const t = data?.ok
    ? data.totais
    : {
        total: inicial?.total ?? 0,
        aprovados: inicial?.aprovados ?? 0,
        negados: inicial?.negados ?? 0,
        avaliados: (inicial?.aprovados ?? 0) + (inicial?.negados ?? 0),
        aguardando: Math.max(0, (inicial?.total ?? 0) - (inicial?.aprovados ?? 0) - (inicial?.negados ?? 0)),
      };
  const areas = data?.ok ? data.por_area : [];

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="jr-card group mb-3 block w-full border-t-4 border-t-[#1f9d55] p-4 text-left transition hover:shadow-[0_6px_18px_rgba(1,28,99,0.14)] sm:mb-4 sm:p-5"
        aria-label={`${t.avaliados} de ${t.total} trabalhos já avaliados. Ver detalhes por área`}
      >
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-[#e8f6ee] text-[#166b3b]">
              <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <span className="block font-heading text-[2rem] font-extrabold leading-none text-navy">
                {num(t.avaliados)}
                <span className="text-[1.35rem] text-tinta-suave">/{num(t.total)}</span>
              </span>
              <span className="mt-1 block text-[0.95rem] font-semibold text-navy">Trabalhos já avaliados</span>
            </div>
          </div>
          <Etiquetas {...t} />
        </div>
        <div className="mt-4 flex items-center gap-3">
          <Barra {...t} />
          <span className="w-14 flex-none text-right text-[0.9rem] font-bold text-navy">{pct(t.avaliados, t.total).toLocaleString("pt-BR")}%</span>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[0.8rem] text-tinta-suave">
          <span className="inline-flex items-center gap-1.5">
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin text-royal" : ""}`} aria-hidden="true" />
            Atualiza sozinho a cada avaliação{data?.atualizado_em ? ` · última às ${hora(data.atualizado_em)}` : ""}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-royal group-hover:underline">
            Ver por área
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
      </button>

      <Dialog open={aberto} onOpenChange={(v) => { setAberto(v); if (v) refetch(); }}>
        <DialogContent className="max-h-[90dvh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-heading text-[1.25rem] text-navy">Avaliação dos trabalhos</DialogTitle>
            <DialogDescription>
              {num(t.avaliados)} de {num(t.total)} trabalhos já avaliados ({pct(t.avaliados, t.total).toLocaleString("pt-BR")}%).
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {[
              { rotulo: "Aprovados", valor: t.aprovados, Icone: ThumbsUp, cor: "bg-[#e8f6ee] text-[#166b3b]" },
              { rotulo: "Recusados", valor: t.negados, Icone: ThumbsDown, cor: "bg-[#fdecee] text-[#a3122a]" },
              { rotulo: "Aguardando", valor: t.aguardando, Icone: Clock, cor: "bg-[#fff6d9] text-[#7a5800]" },
            ].map(({ rotulo, valor, Icone, cor }) => (
              <div key={rotulo} className={`rounded-xl p-3 sm:p-4 ${cor}`}>
                <Icone className="h-5 w-5" aria-hidden="true" />
                <span className="mt-2 block font-heading text-[1.6rem] font-extrabold leading-none">{num(valor)}</span>
                <span className="mt-1 block text-[0.85rem] font-semibold">{rotulo}</span>
              </div>
            ))}
          </div>

          <h3 className="mt-2 font-heading text-[1.05rem] font-extrabold text-navy">Por área (curso)</h3>
          {!areas.length ? (
            <p className="text-tinta-suave">{data ? "Nenhum trabalho submetido." : "Carregando…"}</p>
          ) : (
            <ul className="m-0 list-none space-y-2.5 p-0">
              {areas.map((a) => (
                <li key={a.area} className="rounded-xl border border-linea p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <strong className="text-[0.95rem] text-navy">{a.area}</strong>
                    <span className="text-[0.85rem] font-semibold text-tinta">
                      {num(a.avaliados)}/{num(a.total)} avaliados
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <Barra {...a} alta="h-2.5" />
                    <span className="w-12 flex-none text-right text-[0.8rem] font-bold text-navy">{pct(a.avaliados, a.total).toLocaleString("pt-BR")}%</span>
                  </div>
                  <p className="m-0 mt-1.5 text-[0.82rem] text-tinta-suave">
                    <span className="font-semibold text-[#166b3b]">{num(a.aprovados)} aprovados</span> ·{" "}
                    <span className="font-semibold text-[#a3122a]">{num(a.negados)} recusados</span> ·{" "}
                    <span className="font-semibold text-[#7a5800]">{num(a.aguardando)} aguardando</span>
                  </p>
                </li>
              ))}
            </ul>
          )}

          <Link
            to="/painel/inscricoes"
            className="mt-1 inline-flex items-center gap-1.5 self-start font-semibold text-royal no-underline hover:underline"
          >
            Abrir as submissões
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </DialogContent>
      </Dialog>
    </>
  );
}
