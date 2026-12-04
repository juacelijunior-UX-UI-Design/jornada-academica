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
import { CalendarDays, ClipboardCheck, FileText, Loader2, RefreshCw, ScanLine, Search, Table2, UserCheck, Users, Wifi } from "lucide-react";
import { metricasPainel } from "@/lib/fn-metricas";

// Cores (validadas para daltonismo): submissões x participantes; e situação da avaliação.
const COR = { submissoes: "#0040ce", participantes: "#e0a100", aprovados: "#1f9d55", aguardando: "#9aa3b8", negados: "#d92d20" };
const SECOES = { inscricoes: "na aba Inscrições", visao: "na Visão geral", monitores: "em Monitores", chamada: "na Chamada", checkin: "no Check-in" };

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
  const [buscaMonitor, setBuscaMonitor] = useState("");
  const [todosMonitores, setTodosMonitores] = useState(false);
  const [verMonitores, setVerMonitores] = useState(false);

  const porDia = useMemo(() => data?.por_dia || [], [data]);
  const areas = data?.areas || [];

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
  const alturaAreas = Math.max(220, areas.length * 34 + 60);
  const semAcento = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const monitores = (data.monitores || []).filter((m) => !buscaMonitor.trim() || semAcento(`${m.nome} ${m.email}`).includes(semAcento(buscaMonitor.trim())));
  const maxHoje = Math.max(1, ...(data.monitores || []).map((m) => m.presencas_hoje));
  const LIMITE = 18;
  const monitoresVisiveis = todosMonitores || buscaMonitor.trim() ? monitores : monitores.slice(0, LIMITE);

  return (
    <div className="min-w-0 space-y-5">
      <p className="m-0 flex items-center gap-2 text-[0.82rem] text-tinta-suave">
        <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin text-royal" : ""}`} aria-hidden="true" />
        Atualiza sozinho a cada 15 segundos · última às{" "}
        {new Date(data.atualizado_em).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo" })}
      </p>

      {/* Indicadores */}
      <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <Kpi Icone={Users} rotulo="Inscrições" valor={num(t.inscritos)} detalhe="submissões + participantes" />
        <Kpi Icone={FileText} rotulo="Submissões" valor={num(t.submissoes)} detalhe="trabalhos enviados" />
        <Kpi Icone={UserCheck} rotulo="Participantes" valor={num(t.participantes)} detalhe="ouvintes" />
        <Kpi Icone={CalendarDays} rotulo="Inscrições hoje" valor={num(t.hoje)} detalhe={ddmm(data.hoje)} />
        <Kpi Icone={ClipboardCheck} rotulo="Trabalhos avaliados" valor={`${num(t.avaliados)}/${num(t.submissoes)}`} detalhe={`${t.submissoes ? Math.round((t.avaliados / t.submissoes) * 100) : 0}% concluído`} destaque />
        <Kpi Icone={Wifi} rotulo="Professores online" valor={num(t.online)} detalhe="com o painel aberto agora" />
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

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:items-stretch">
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
          <ul className="m-0 mt-3 list-none space-y-2 p-0">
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
        <section className="jr-card min-w-0 p-5">
          <h2 className="font-heading text-[1.1rem] font-extrabold text-navy">Trabalhos por área</h2>
          <p className="jr-legenda mt-0.5">Submissões de cada curso e a situação da avaliação.</p>
          <div className="mt-3 w-full" style={{ height: alturaAreas }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={areas} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 0 }} barCategoryGap="22%">
                <CartesianGrid horizontal={false} stroke="#e3e8f4" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "#5b6480" }} tickLine={false} axisLine={{ stroke: "#c9d1e4" }} />
                <YAxis type="category" dataKey="area" width={112} tick={{ fontSize: 12, fill: "#1a1f36" }} tickLine={false} axisLine={false} interval={0} />
                <Tooltip content={<CaixaTooltip />} cursor={{ fill: "rgba(1,28,99,0.06)" }} />
                <Legend wrapperStyle={{ fontSize: 13, paddingTop: 6 }} iconType="square" formatter={legendaTexto} />
                <Bar dataKey="aprovados" name="Aprovados" stackId="a" fill={COR.aprovados} stroke="#fff" strokeWidth={1} />
                <Bar dataKey="aguardando" name="Aguardando" stackId="a" fill={COR.aguardando} stroke="#fff" strokeWidth={1} />
                <Bar dataKey="negados" name="Negados" stackId="a" fill={COR.negados} stroke="#fff" strokeWidth={1} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Monitores: presenças registradas */}
      <section className="jr-card min-w-0 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-heading text-[1.1rem] font-extrabold text-navy">
              <ScanLine className="h-5 w-5 text-royal" aria-hidden="true" />
              Monitores: presenças registradas
            </h2>
            <p className="jr-legenda mt-0.5">Check-ins feitos por cada monitor hoje e no total. Online = painel aberto nos últimos 2 minutos.</p>
          </div>
          {verMonitores && (
          <label className="relative w-full sm:w-72">
            <span className="sr-only">Buscar monitor</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tinta-suave" aria-hidden="true" />
            <input
              type="search"
              value={buscaMonitor}
              onChange={(e) => setBuscaMonitor(e.target.value)}
              placeholder="Buscar monitor"
              className="jr-input !min-h-10 pl-9"
            />
          </label>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { rotulo: "Presenças hoje", valor: t.presencas_hoje },
            { rotulo: "Presenças no total", valor: t.presencas },
            { rotulo: "Monitores online", valor: `${num(t.monitores_online)}/${num(t.monitores)}` },
            { rotulo: "Registraram hoje", valor: `${num(t.monitores_ativos_hoje)}/${num(t.monitores)}` },
          ].map((k) => (
            <div key={k.rotulo} className="rounded-xl bg-fundo px-3 py-2.5">
              <span className="block font-heading text-[1.35rem] font-extrabold leading-none text-navy">{typeof k.valor === "number" ? num(k.valor) : k.valor}</span>
              <span className="mt-1 block text-[0.78rem] font-semibold text-tinta-suave">{k.rotulo}</span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setVerMonitores((v) => !v);
            setBuscaMonitor("");
            setTodosMonitores(false);
          }}
          aria-expanded={verMonitores}
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-navy px-4 text-[0.9rem] font-bold text-white hover:bg-royal"
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          {verMonitores ? "Esconder monitores" : "Ver monitores e quem está online"}
          {!verMonitores && t.monitores_online > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[0.75rem]">
              <span className="h-2 w-2 rounded-full bg-[#3ccb7f]" aria-hidden="true" />
              {num(t.monitores_online)} online
            </span>
          )}
        </button>

        {!verMonitores ? null : monitores.length === 0 ? (
          <p className="mt-4 text-tinta-suave">Nenhum monitor encontrado.</p>
        ) : (
          <ul className="m-0 mt-4 grid list-none gap-2 p-0 sm:grid-cols-2 xl:grid-cols-3">
            {monitoresVisiveis.map((m) => (
              <li key={m.id} className={`min-w-0 rounded-xl border p-3 ${m.online ? "border-[#1f9d55] bg-[#f1faf4]" : "border-linea"}`}>
                <div className="flex items-center gap-3">
                  <span className="relative flex-none">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-navy font-heading text-[0.72rem] font-extrabold text-amarelo">{iniciais(m.nome)}</span>
                    <span className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${m.online ? "bg-[#1f9d55]" : "bg-[#c9d1e4]"}`} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1 leading-tight">
                    <strong className="block truncate text-[0.88rem] text-navy" title={m.nome}>{m.nome}</strong>
                    <span className={`block truncate text-[0.74rem] ${m.online ? "font-semibold text-[#146c3a]" : "text-tinta-suave"}`}>
                      {m.online ? `Online ${SECOES[m.visto_onde] || "no painel"}` : m.visto_em ? `Visto ${haQuanto(m.visto_em)}` : "Ainda não abriu o painel"}
                    </span>
                    <span className="block truncate text-[0.72rem] text-tinta-suave">
                      {m.ultima_presenca ? `Último check-in ${haQuanto(m.ultima_presenca)}` : "Nenhum check-in ainda"}
                    </span>
                  </div>
                  <div className="flex-none text-right leading-tight">
                    <span className="block font-heading text-[1.15rem] font-extrabold text-navy">{num(m.presencas_hoje)}</span>
                    <span className="block text-[0.7rem] text-tinta-suave">hoje · {num(m.presencas)} total</span>
                  </div>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e3e8f4]" aria-hidden="true">
                  <div className="h-full rounded-full bg-royal transition-[width] duration-500" style={{ width: `${(m.presencas_hoje / maxHoje) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
        {verMonitores && !buscaMonitor.trim() && monitores.length > LIMITE && (
          <button
            type="button"
            onClick={() => setTodosMonitores((v) => !v)}
            className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-linea px-4 text-[0.88rem] font-semibold text-royal hover:bg-fundo"
          >
            {todosMonitores ? "Mostrar menos" : `Ver todos os ${num(monitores.length)} monitores`}
          </button>
        )}
      </section>
    </div>
  );
}
