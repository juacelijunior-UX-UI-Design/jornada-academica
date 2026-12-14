import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CalendarDays, CheckCircle2, ClipboardCheck, Clock, FileSpreadsheet, FileText, Loader2, Table2, UserCheck, Users, XCircle } from "lucide-react";
import { metricasPainel } from "@/lib/fn-metricas";
import TrabalhosPorArea from "@/components/painel/TrabalhosPorArea";
import PresencasMetricas from "@/components/painel/PresencasMetricas";
import SecaoMetricas from "@/components/painel/SecaoMetricas";
import MetricasNav from "@/components/painel/MetricasNav";
import CertificadosMetricas from "@/components/painel/CertificadosMetricas";

// Cores (validadas para daltonismo): submissões x participantes; e situação da avaliação.
const COR = { submissoes: "#0040ce", participantes: "#e0a100", aprovados: "#1f9d55", aguardando: "#9aa3b8", negados: "#d92d20" };
const SECOES = { inscricoes: "na aba Inscrições", visao: "na Visão geral", monitores: "em Monitores", chamada: "na Chamada", checkin: "no Check-in", fichas: "nas Fichas" };

const num = (v) => Number(v || 0).toLocaleString("pt-BR");
// Texto da legenda em cor de texto (a cor da série fica só no quadradinho).
const legendaTexto = (valor) => <span style={{ color: "#1a1f36" }}>{valor}</span>;
const ddmm = (dia) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
function haQuanto(iso, agora = Date.now()) {
  if (!iso) return "nunca";
  const min = Math.round((agora - new Date(iso).getTime()) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });
}
const iniciais = (nome) =>
  String(nome || "?").split(/\s+/).filter((p) => p.length > 2).filter((_, i, a) => i === 0 || i === a.length - 1).map((p) => p[0].toUpperCase()).join("") || "?";

function Kpi({ Icone, rotulo, valor, detalhe, destaque }) {
  return (
    <div className={`jr-card flex min-w-0 flex-col p-4 ${destaque ? "border-t-4 border-t-[#1f9d55]" : ""}`}>
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#e9effc] text-royal">
        <Icone className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
      </span>
      <span className="mt-3 block font-heading text-[1.8rem] font-extrabold leading-none text-navy">{valor}</span>
      <span className="mt-1.5 block text-[0.88rem] font-semibold leading-snug text-navy">{rotulo}</span>
      {detalhe && <span className="mt-0.5 block text-[0.78rem] leading-snug text-tinta-suave">{detalhe}</span>}
    </div>
  );
}

// Quantas fichas de avaliação cada professor concluiu (barra proporcional ao maior), com as de hoje e as em andamento.
function FichasPorProfessor({ lista }) {
  const [tabela, setTabela] = useState(false);
  const max = Math.max(1, ...lista.map((p) => p.concluidas));
  const total = lista.reduce((s, p) => s + p.concluidas, 0);
  return (
    <section className="jr-card min-w-0 p-5" aria-label="Fichas de avaliação por professor">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-heading text-[1.1rem] font-extrabold text-navy">
            <FileSpreadsheet className="h-5 w-5 text-royal" aria-hidden="true" />
            Fichas de avaliação por professor
          </h2>
          <p className="jr-legenda mt-0.5">
            <strong className="text-navy">{num(total)}</strong> fichas concluídas por <strong className="text-navy">{num(lista.length)}</strong> avaliadores. Cada ficha é de um professor para um trabalho.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setTabela((v) => !v)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-linea px-3 text-[0.85rem] font-semibold text-royal hover:bg-fundo"
        >
          <Table2 className="h-4 w-4" aria-hidden="true" />
          {tabela ? "Ver barras" : "Ver tabela"}
        </button>
      </div>
      {tabela ? (
        <div className="mt-4 max-h-[28rem] overflow-auto rounded-lg border border-linea">
          <table className="w-full text-left text-[0.88rem]">
            <thead className="sticky top-0 bg-navy text-[0.78rem] uppercase tracking-wide text-white">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Professor</th>
                <th className="px-3 py-2 text-right">Concluídas</th>
                <th className="px-3 py-2 text-right">Hoje</th>
                <th className="px-3 py-2 text-right">Em andamento</th>
                <th className="px-3 py-2 text-right">Última</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((p, i) => (
                <tr key={p.nome + i} className="border-t border-linea">
                  <td className="px-3 py-1.5 text-tinta-suave">{i + 1}</td>
                  <td className="px-3 py-1.5 font-semibold text-navy">{p.nome}{p.externo ? " (externo)" : ""}</td>
                  <td className="px-3 py-1.5 text-right font-semibold text-navy">{num(p.concluidas)}</td>
                  <td className="px-3 py-1.5 text-right">{num(p.hoje)}</td>
                  <td className="px-3 py-1.5 text-right">{num(p.andamento)}</td>
                  <td className="px-3 py-1.5 text-right text-tinta-suave">{haQuanto(p.ultima)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ol className="m-0 mt-4 grid list-none grid-cols-1 gap-x-6 gap-y-2.5 p-0 lg:grid-cols-2">
          {lista.map((p, i) => (
            <li key={p.nome + i} className="min-w-0">
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="w-5 flex-none text-right text-[0.78rem] font-bold text-tinta-suave">{i + 1}</span>
                  <span className="truncate text-[0.9rem] font-semibold text-navy" title={p.nome}>
                    {p.nome}
                    {p.externo && <span className="ml-1 text-[0.72rem] font-normal text-tinta-suave">(externo)</span>}
                  </span>
                </span>
                <span className="flex-none text-[0.95rem] font-extrabold text-navy">{num(p.concluidas)}</span>
              </div>
              <div className="ml-7 mt-1 h-2 overflow-hidden rounded-full bg-[#e3e8f4]" aria-hidden="true">
                <div className="h-full rounded-full bg-[#0040ce]" style={{ width: `${(p.concluidas / max) * 100}%` }} />
              </div>
              <span className="ml-7 mt-0.5 block text-[0.74rem] text-tinta-suave">
                {p.hoje ? `${num(p.hoje)} hoje` : "nenhuma hoje"}
                {p.andamento ? ` · ${num(p.andamento)} em andamento` : ""}
                {p.ultima ? ` · última ${haQuanto(p.ultima)}` : ""}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function CaixaTooltip({ active, payload, label, rotuloX }) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s, p) => s + Number(p.value || 0), 0);
  return (
    <div className="rounded-lg border border-linea bg-white px-3 py-2 text-[0.82rem] shadow-lg">
      <p className="m-0 mb-1 font-bold text-navy">{rotuloX ? rotuloX(label) : label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="m-0 flex items-center gap-2 text-tinta">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} aria-hidden="true" />
          {p.name}: <strong className="text-navy">{num(p.value)}</strong>
        </p>
      ))}
      {payload.length > 1 && <p className="m-0 mt-1 border-t border-linea pt-1 text-tinta-suave">Total: <strong className="text-navy">{num(total)}</strong></p>}
    </div>
  );
}

// Aba Métricas (administrador): atualiza sozinha a cada 15 s.
export default function MetricasPainel() {
  const carregar = useServerFn(metricasPainel);
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["metricas-painel"],
    queryFn: () => carregar(),
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
  });
  const [tabelaDias, setTabelaDias] = useState(false);

  const porDia = useMemo(() => data?.por_dia || [], [data]);
  const areas = data?.areas || [];
  // Situação das submissões somada de todas as áreas (aprovadas, aguardando, negadas).
  const situacao = useMemo(
    () =>
      areas.reduce(
        (s, a) => ({
          aprovados: s.aprovados + (a.aprovados || 0),
          aguardando: s.aguardando + (a.aguardando || 0),
          negados: s.negados + (a.negados || 0),
        }),
        { aprovados: 0, aguardando: 0, negados: 0 },
      ),
    [areas],
  );

  if (isLoading) {
    return (
      <p className="jr-card flex items-center gap-3 p-6 text-tinta-suave">
        <Loader2 className="h-5 w-5 animate-spin text-royal" aria-hidden="true" /> Carregando métricas…
      </p>
    );
  }
  if (!data?.ok) return <div className="jr-alerta jr-alerta-erro">{data?.erro || "Não foi possível carregar as métricas."}</div>;

  const t = data.totais;
  const online = data.professores.filter((p) => p.online);

  return (
    <div className="min-w-0 space-y-7">
      <MetricasNav atualizadoEm={data.atualizado_em} atualizando={isFetching} />

      {data.certificados && <CertificadosMetricas certificados={data.certificados} />}

      {data.presencas && <PresencasMetricas presencas={data.presencas} hoje={data.hoje} />}

      <SecaoMetricas
        id="inscricoes"
        numero="3"
        Icone={Users}
        titulo="Inscrições"
        descricao="Quantas pessoas se inscreveram, de que tipo e em que dias."
      >
        <section aria-label="Indicadores de inscrições" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Kpi Icone={Users} rotulo="Inscrições" valor={num(t.inscritos)} detalhe="submissões + participantes" />
          <Kpi Icone={FileText} rotulo="Submissões" valor={num(t.submissoes)} detalhe="trabalhos enviados" />
          <Kpi Icone={UserCheck} rotulo="Participantes" valor={num(t.participantes)} detalhe="ouvintes" />
          <Kpi Icone={CalendarDays} rotulo="Inscrições hoje" valor={num(t.hoje)} detalhe={ddmm(data.hoje)} />
        </section>

        {/* Inscrições por dia */}
      <section className="jr-card min-w-0 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-heading text-[1.1rem] font-extrabold text-navy">Inscrições por dia</h2>
            <p className="jr-legenda mt-0.5">Submissões de trabalho e inscrições de participante, pela data da inscrição (horário de Brasília).</p>
          </div>
          <button
            type="button"
            onClick={() => setTabelaDias((v) => !v)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-linea px-3 text-[0.85rem] font-semibold text-royal hover:bg-fundo"
          >
            <Table2 className="h-4 w-4" aria-hidden="true" />
            {tabelaDias ? "Ver gráfico" : "Ver tabela"}
          </button>
        </div>
        {tabelaDias ? (
          <div className="mt-4 max-h-[22rem] overflow-auto rounded-lg border border-linea">
            <table className="w-full text-left text-[0.88rem]">
              <thead className="sticky top-0 bg-navy text-[0.78rem] uppercase tracking-wide text-white">
                <tr><th className="px-3 py-2">Dia</th><th className="px-3 py-2 text-right">Submissões</th><th className="px-3 py-2 text-right">Participantes</th><th className="px-3 py-2 text-right">Total</th></tr>
              </thead>
              <tbody>
                {[...porDia].reverse().map((d) => (
                  <tr key={d.dia} className="border-t border-linea">
                    <td className="px-3 py-1.5 font-semibold text-navy">{ddmm(d.dia)}</td>
                    <td className="px-3 py-1.5 text-right">{num(d.submissoes)}</td>
                    <td className="px-3 py-1.5 text-right">{num(d.participantes)}</td>
                    <td className="px-3 py-1.5 text-right font-semibold text-navy">{num(d.submissoes + d.participantes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4 h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={porDia} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barGap={2} barCategoryGap="18%">
                <CartesianGrid vertical={false} stroke="#e3e8f4" />
                <XAxis dataKey="dia" tickFormatter={ddmm} tick={{ fontSize: 12, fill: "#5b6480" }} tickLine={false} axisLine={{ stroke: "#c9d1e4" }} minTickGap={8} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#5b6480" }} tickLine={false} axisLine={false} width={44} />
                <Tooltip content={<CaixaTooltip rotuloX={ddmm} />} cursor={{ fill: "rgba(1,28,99,0.06)" }} />
                <Legend wrapperStyle={{ fontSize: 13, paddingTop: 6 }} iconType="square" formatter={legendaTexto} />
                <Bar dataKey="submissoes" name="Submissões" fill={COR.submissoes} radius={[4, 4, 0, 0]} maxBarSize={22} />
                <Bar dataKey="participantes" name="Participantes" fill={COR.participantes} radius={[4, 4, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        </section>
      </SecaoMetricas>

      <SecaoMetricas
        id="avaliacao"
        numero="4"
        Icone={ClipboardCheck}
        titulo="Avaliação dos trabalhos"
        descricao="Situação de cada submissão e o ritmo dos professores avaliadores."
      >
        <section aria-label="Indicadores de avaliação" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Kpi Icone={ClipboardCheck} rotulo="Trabalhos avaliados" valor={`${num(t.avaliados)}/${num(t.submissoes)}`} detalhe={`${t.submissoes ? Math.round((t.avaliados / t.submissoes) * 100) : 0}% concluído`} destaque />
          <Kpi
            Icone={FileSpreadsheet}
            rotulo="Trabalhos avaliados na ficha"
            valor={`${(t.fichas_total ? (t.fichas_com / t.fichas_total) * 100 : 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`}
            detalhe={`${num(t.fichas_com)} de ${num(t.fichas_total)} trabalhos com ficha concluída`}
            destaque
          />
          <Kpi Icone={CheckCircle2} rotulo="Aprovados" valor={num(situacao.aprovados)} detalhe="liberados para apresentar" />
          <Kpi Icone={Clock} rotulo="Aguardando" valor={num(situacao.aguardando)} detalhe="ainda sem avaliação" />
          <Kpi Icone={XCircle} rotulo="Negados" valor={num(situacao.negados)} detalhe="não aprovados" />
        </section>

        {t.fichas_por_dia?.length > 0 && (
          <section className="jr-card min-w-0 p-5" aria-label="Trabalhos avaliados na ficha por dia de apresentação">
            <h2 className="flex items-center gap-2 font-heading text-[1.1rem] font-extrabold text-navy">
              <FileSpreadsheet className="h-5 w-5 text-royal" aria-hidden="true" />
              Trabalhos avaliados na ficha, por dia
            </h2>
            <p className="jr-legenda mt-0.5">Trabalhos com ficha concluída / total de trabalhos do dia, pelo cronograma de apresentações.</p>
            <ul className="m-0 mt-4 grid list-none gap-3 p-0 sm:grid-cols-2">
              {t.fichas_por_dia.map((d) => {
                const p = d.total ? (d.com / d.total) * 100 : 0;
                return (
                  <li key={d.dia} className="min-w-0 rounded-xl border border-linea px-4 py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2 text-[0.95rem] font-bold text-navy">
                        <CalendarDays className="h-4 w-4 flex-none text-royal" aria-hidden="true" />
                        <span className="truncate">{d.rotulo}</span>
                      </span>
                      <span className="flex-none font-heading text-[1.6rem] font-extrabold leading-none text-navy">
                        {p.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%
                      </span>
                    </div>
                    <div
                      className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#e3e8f4]"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(p)}
                      aria-label={`${d.rotulo}: ${Math.round(p)}%`}
                    >
                      <div className="h-full rounded-full bg-[#0040ce] transition-[width] duration-500" style={{ width: `${p}%` }} />
                    </div>
                    <p className="m-0 mt-1.5 text-[0.8rem] text-tinta-suave">
                      {num(d.com)} de {num(d.total)} trabalhos com ficha concluída · faltam {num(d.total - d.com)}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {data.fichas_professores?.length > 0 && <FichasPorProfessor lista={data.fichas_professores} />}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5">
        {/* Professores em tempo real */}
        <section className="jr-card min-w-0 p-5">
          <h2 className="flex items-center gap-2 font-heading text-[1.1rem] font-extrabold text-navy">
            <span className="relative flex h-3 w-3" aria-hidden="true">
              {online.length > 0 && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1f9d55] opacity-60" />}
              <span className={`relative inline-flex h-3 w-3 rounded-full ${online.length ? "bg-[#1f9d55]" : "bg-[#9aa3b8]"}`} />
            </span>
            Professores avaliando em tempo real
          </h2>
          <p className="jr-legenda mt-0.5">
            <strong className="text-navy">{online.length}</strong> online agora (painel aberto nos últimos 2 minutos). Avaliações feitas por cada um, hoje e no total.
          </p>
          <ul className="m-0 mt-3 grid list-none grid-cols-1 gap-2 p-0 md:grid-cols-2">
            {data.professores.map((p) => (
              <li key={p.id} className={`flex items-center gap-3 rounded-xl border p-3 ${p.online ? "border-[#1f9d55] bg-[#f1faf4]" : "border-linea"}`}>
                <span className="relative flex-none">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-navy font-heading text-[0.78rem] font-extrabold text-amarelo">{iniciais(p.nome)}</span>
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${p.online ? "bg-[#1f9d55]" : "bg-[#c9d1e4]"}`}
                    aria-hidden="true"
                  />
                </span>
                <div className="min-w-0 flex-1 leading-tight">
                  <strong className="block truncate text-[0.92rem] text-navy" title={p.nome}>{p.nome}</strong>
                  <span className={`block text-[0.78rem] ${p.online ? "font-semibold text-[#146c3a]" : "text-tinta-suave"}`}>
                    {p.online ? `Online ${SECOES[p.visto_onde] || "no painel"}` : `Visto ${haQuanto(p.visto_em)}`}
                    {p.ultima_avaliacao ? ` · última avaliação ${haQuanto(p.ultima_avaliacao)}` : ""}
                  </span>
                </div>
                <div className="flex-none text-right leading-tight">
                  <span className="block font-heading text-[1.15rem] font-extrabold text-navy">{num(p.avaliacoes)}</span>
                  <span className="block text-[0.72rem] text-tinta-suave">{p.avaliacoes_hoje ? `${num(p.avaliacoes_hoje)} hoje` : "avaliados"}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Áreas */}
        <TrabalhosPorArea areas={areas} />
      </div>
      </SecaoMetricas>
    </div>
  );
}