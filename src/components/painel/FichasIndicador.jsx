import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, CalendarDays, CalendarX, ChevronRight, CircleDashed, FileCheck2, FileSpreadsheet, Image, Mic, PencilLine, RefreshCw, Shapes } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { resumoFichas } from "@/lib/fn-fichas";
import { FUSO, formatarHora, instante } from "@/lib/datahora";

const num = (v) => Number(v || 0).toLocaleString("pt-BR");
const pct = (parte, total) => (total ? Math.round((parte / total) * 1000) / 10 : 0);
const nota = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const TZ = { timeZone: FUSO };
const hora = (iso, seg = false) => formatarHora(iso, seg ? { second: "2-digit" } : {});
const dia = (iso) => (instante(iso) ? instante(iso).toLocaleDateString("pt-BR", { ...TZ, day: "2-digit", month: "2-digit" }) : "");
const quando = (iso) => {
  if (!instante(iso)) return "";
  const hoje = new Intl.DateTimeFormat("en-CA", TZ).format(new Date());
  const d = new Intl.DateTimeFormat("en-CA", TZ).format(instante(iso));
  return d === hoje ? hora(iso) : `${dia(iso)} ${hora(iso)}`;
};
const iniciais = (nome) =>
  String(nome || "?")
    .split(/\s+/)
    .filter((p) => p.length > 2)
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .map((p) => p[0].toUpperCase())
    .join("") || "?";

function Barra({ com_ficha, andamento, total, alta = "h-3" }) {
  return (
    <div className={`${alta} flex-1 overflow-hidden rounded-full bg-[#e3e8f4]`} aria-hidden="true">
      <div className="flex h-full">
        <div className="h-full bg-[#0040ce] transition-[width] duration-500" style={{ width: `${pct(com_ficha, total)}%` }} />
        <div className="h-full bg-[#ffcb0c] transition-[width] duration-500" style={{ width: `${pct(andamento, total)}%` }} />
      </div>
    </div>
  );
}

const ICONE_MODALIDADE = { banner: Image, comunicacao_oral: Mic };

// "22 trabalhos com 2 avaliadores" — explica por que há mais fichas concluídas que trabalhos com ficha.
const textoMulti = (n, max) =>
  `${num(n)} ${n === 1 ? "trabalho" : "trabalhos"} com ${max > 2 ? "2 ou mais" : "2"} avaliadores`;
const iconeGrupo = (chave) => ICONE_MODALIDADE[chave] || (chave === "fora" ? CalendarX : /^\d{4}-/.test(chave) ? CalendarDays : Shapes);

// Andamento de um grupo (modalidade ou dia de apresentação): trabalhos avaliados/total, barra e contagens.
function LinhaModalidade({ m, max = 2 }) {
  const Icone = iconeGrupo(m.chave);
  return (
    <li className="min-w-0 rounded-xl border border-linea px-3.5 py-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 text-[0.92rem] font-bold text-navy">
          <Icone className="h-4 w-4 flex-none text-royal" aria-hidden="true" />
          <span className="truncate">{m.rotulo}</span>
        </span>
        <span className="flex-none font-heading text-[1.15rem] font-extrabold leading-none text-navy">
          {num(m.com_ficha)}
          <span className="text-[0.85rem] text-tinta-suave">/{num(m.total)}</span>
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2.5">
        <Barra {...m} alta="h-2" />
        <span className="w-12 flex-none text-right text-[0.8rem] font-bold text-navy">{pct(m.com_ficha, m.total).toLocaleString("pt-BR")}%</span>
      </div>
      <p className="m-0 mt-1.5 text-[0.76rem] text-tinta-suave">
        {num(m.fichas)} ficha(s) concluída(s){m.multi ? ` (${textoMulti(m.multi, max)})` : ""} · {num(m.andamento)} em andamento · {num(m.sem_ficha)} sem ficha
      </p>
    </li>
  );
}

// Uma ficha lançada: quem avaliou, qual trabalho, nota e horário.
function ItemFicha({ f, compacto = false }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-navy font-heading text-[0.72rem] font-extrabold text-amarelo">
        {iniciais(f.avaliador)}
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-[0.88rem] font-bold text-navy">{f.avaliador}</span>
        <span className="block truncate text-[0.8rem] text-tinta-suave" title={f.trabalho}>
          {f.modalidade && (
            <span className="mr-1.5 inline-block rounded bg-[#eef1f7] px-1.5 py-px text-[0.7rem] font-bold uppercase tracking-wide text-tinta">
              {f.modalidade}
            </span>
          )}
          {f.trabalho}
          {!compacto && f.curso ? ` · ${f.curso}` : ""}
        </span>
      </div>
      <div className="flex-none text-right leading-tight">
        <span
          className={`inline-block rounded-full px-2 py-0.5 text-[0.78rem] font-bold ${
            f.completa ? "bg-[#e6eeff] text-[#0040ce]" : "bg-[#fff6d9] text-[#7a5800]"
          }`}
        >
          {f.completa ? `${nota(f.total)}/100` : "Em andamento"}
        </span>
        <span className="mt-0.5 block text-[0.76rem] font-semibold text-tinta-suave">{quando(f.em)}</span>
      </div>
    </li>
  );
}

// Indicador "X/Total trabalhos com ficha" + últimas fichas lançadas. Só administração e suporte
// (o servidor recusa os demais). Atualiza sozinho a cada 15 s e ao voltar para a aba.
export default function FichasIndicador() {
  const carregar = useServerFn(resumoFichas);
  const [aberto, setAberto] = useState(false);
  const { data, isFetching, refetch } = useQuery({
    queryKey: ["resumo-fichas"],
    queryFn: () => carregar(),
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
  });
  if (data && !data.ok) return null;
  const t = data?.totais ?? { total: 0, com_ficha: 0, andamento: 0, sem_ficha: 0, fichas: 0 };
  const ultimas = data?.ultimas ?? [];
  const professores = data?.professores ?? [];
  const modalidades = data?.por_modalidade ?? [];
  const dias = data?.por_dia ?? [];

  return (
    <>
      <section className="jr-card mb-3 border-t-4 border-t-[#0040ce] p-4 sm:mb-4 sm:p-5" aria-label="Andamento das fichas de avaliação">
        <button type="button" onClick={() => setAberto(true)} className="group block w-full text-left">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-[#e6eeff] text-[#0040ce]">
                <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <span className="block font-heading text-[2rem] font-extrabold leading-none text-navy">
                  {num(t.com_ficha)}
                  <span className="text-[1.35rem] text-tinta-suave">/{num(t.total)}</span>
                </span>
                <span className="mt-1 block text-[0.95rem] font-semibold text-navy">Trabalhos com ficha de avaliação</span>
              </div>
            </div>
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0 text-[0.85rem] font-semibold">
              <li className="inline-flex items-center gap-1.5 rounded-full bg-[#e6eeff] px-3 py-1 text-[#0040ce]">
                <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" /> {num(t.fichas)} fichas concluídas
                {t.multi > 0 && <span className="font-normal">· {textoMulti(t.multi, t.max_avaliadores)}</span>}
              </li>
              <li className="inline-flex items-center gap-1.5 rounded-full bg-[#fff6d9] px-3 py-1 text-[#7a5800]">
                <PencilLine className="h-3.5 w-3.5" aria-hidden="true" /> {num(t.andamento)} em andamento
              </li>
              <li className="inline-flex items-center gap-1.5 rounded-full bg-[#eef1f7] px-3 py-1 text-tinta-suave">
                <CircleDashed className="h-3.5 w-3.5" aria-hidden="true" /> {num(t.sem_ficha)} sem ficha
              </li>
            </ul>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <Barra {...t} />
            <span className="w-14 flex-none text-right text-[0.9rem] font-bold text-navy">{pct(t.com_ficha, t.total).toLocaleString("pt-BR")}%</span>
          </div>
        </button>

        {dias.length > 0 && (
          <div className="mt-4 border-t border-linea pt-3">
            <h3 className="m-0 text-[0.82rem] font-bold uppercase tracking-wide text-tinta-suave">Por dia de apresentação</h3>
            <p className="m-0 mt-0.5 text-[0.76rem] text-tinta-suave">Trabalhos avaliados / total de trabalhos do dia, pelo cronograma.</p>
            <ul className="m-0 mt-2 grid list-none gap-2 p-0 sm:grid-cols-2">
              {dias.map((d) => (
                <LinhaModalidade key={d.chave} m={d} max={t.max_avaliadores} />
              ))}
            </ul>
          </div>
        )}

        {modalidades.length > 0 && (
          <div className="mt-4 border-t border-linea pt-3">
            <h3 className="m-0 text-[0.82rem] font-bold uppercase tracking-wide text-tinta-suave">Por modalidade</h3>
            <ul className="m-0 mt-2 grid list-none gap-2 p-0 sm:grid-cols-2">
              {modalidades.map((m) => (
                <LinhaModalidade key={m.chave} m={m} max={t.max_avaliadores} />
              ))}
            </ul>
          </div>
        )}

        <div className="mt-4 border-t border-linea pt-3">
          <h3 className="m-0 text-[0.82rem] font-bold uppercase tracking-wide text-tinta-suave">Últimas avaliações</h3>
          {ultimas.length ? (
            <ul className="m-0 list-none divide-y divide-linea p-0">
              {ultimas.slice(0, 5).map((f) => (
                <ItemFicha key={f.id} f={f} compacto />
              ))}
            </ul>
          ) : (
            <p className="m-0 mt-2 text-[0.88rem] text-tinta-suave">
              {data ? "Nenhuma ficha lançada ainda. As avaliações aparecem aqui assim que os professores salvarem." : "Carregando…"}
            </p>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[0.8rem] text-tinta-suave">
          <span className="inline-flex items-center gap-1.5">
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin text-royal" : ""}`} aria-hidden="true" />
            Atualiza sozinho a cada ficha{data?.atualizado_em ? ` · última às ${hora(data.atualizado_em, true)}` : ""}
          </span>
          <button type="button" onClick={() => setAberto(true)} className="inline-flex items-center gap-1 font-semibold text-royal hover:underline">
            Ver todas e por professor
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      <Dialog open={aberto} onOpenChange={(v) => { setAberto(v); if (v) refetch(); }}>
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-2xl overflow-x-hidden overflow-y-auto p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-heading text-[1.25rem] text-navy">Fichas de avaliação</DialogTitle>
            <DialogDescription>
              {num(t.com_ficha)} de {num(t.total)} trabalhos já têm ficha concluída ({pct(t.com_ficha, t.total).toLocaleString("pt-BR")}%).
              {t.multi > 0 && ` São ${num(t.fichas)} fichas porque ${textoMulti(t.multi, t.max_avaliadores)}.`}
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-3">
            <Barra {...t} />
            <span className="w-14 flex-none text-right text-[0.9rem] font-bold text-navy">
              {pct(t.com_ficha, t.total).toLocaleString("pt-BR")}%
            </span>
          </div>

          {dias.length > 0 && (
            <section className="min-w-0">
              <h3 className="m-0 font-heading text-[1.05rem] font-extrabold text-navy">Por dia de apresentação</h3>
              <ul className="m-0 mt-2 grid list-none gap-2 p-0 sm:grid-cols-2">
                {dias.map((d) => (
                  <LinhaModalidade key={d.chave} m={d} max={t.max_avaliadores} />
                ))}
              </ul>
            </section>
          )}

          {modalidades.length > 0 && (
            <section className="min-w-0">
              <h3 className="m-0 font-heading text-[1.05rem] font-extrabold text-navy">Por modalidade</h3>
              <ul className="m-0 mt-2 grid list-none gap-2 p-0 sm:grid-cols-2">
                {modalidades.map((m) => (
                  <LinhaModalidade key={m.chave} m={m} max={t.max_avaliadores} />
                ))}
              </ul>
            </section>
          )}

          <section className="min-w-0">
            <h3 className="m-0 font-heading text-[1.05rem] font-extrabold text-navy">Por professor</h3>
            <p className="jr-legenda m-0 mt-0.5">Quem já lançou fichas e quando foi a última.</p>
            {professores.length ? (
              <ul className="m-0 mt-2 list-none divide-y divide-linea p-0">
                {professores.map((p) => (
                  <li key={p.nome} className="flex min-w-0 items-center gap-3 py-2.5">
                    <span
                      className="grid h-9 w-9 flex-none place-items-center rounded-full bg-navy font-heading text-[0.72rem] font-extrabold text-amarelo"
                      aria-hidden="true"
                    >
                      {iniciais(p.nome)}
                    </span>
                    <div className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate text-[0.9rem] font-bold text-navy" title={p.nome}>
                        {p.nome}
                      </span>
                      <span className="block text-[0.76rem] text-tinta-suave">
                        {p.ultima ? `Última às ${quando(p.ultima)}` : "Nenhuma ficha ainda"}
                      </span>
                    </div>
                    <div className="flex-none text-right text-[0.78rem] font-semibold leading-tight">
                      <span className="block text-[#0040ce]">{num(p.completas)} concluída(s)</span>
                      {p.incompletas > 0 && <span className="block text-[#7a5800]">{num(p.incompletas)} em andamento</span>}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-tinta-suave">Nenhum professor lançou ficha ainda.</p>
            )}
          </section>

          <section className="min-w-0">
            <h3 className="m-0 font-heading text-[1.05rem] font-extrabold text-navy">Histórico</h3>
            <p className="jr-legenda m-0 mt-0.5">Fichas lançadas, das mais recentes para as mais antigas.</p>
            {ultimas.length ? (
              <ul className="m-0 mt-2 list-none divide-y divide-linea p-0">
                {ultimas.map((f) => (
                  <ItemFicha key={f.id} f={f} />
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-tinta-suave">Nenhuma ficha lançada ainda.</p>
            )}
          </section>

          <Link to="/painel/fichas" className="mt-1 inline-flex items-center gap-1.5 self-start font-semibold text-royal no-underline hover:underline">
            Abrir as fichas
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </DialogContent>
      </Dialog>
    </>
  );
}