import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CalendarCheck, ClipboardCheck, Ear, Presentation, Table2, UserRoundCheck } from "lucide-react";
import SecaoMetricas from "@/components/painel/SecaoMetricas";

// Cores validadas para daltonismo, nesta ordem (vizinhas na barra segmentada).
const TIPOS = [
  { chave: "qr", rotulo: "QR Code", cor: "#0040ce" },
  { chave: "cpf", rotulo: "CPF digitado", cor: "#e0a100" },
  { chave: "checkin", rotulo: "Check-in (QR ou CPF)", cor: "#00a888" },
  { chave: "chamada", rotulo: "Chamada (lista)", cor: "#9b4dca" },
  { chave: "", rotulo: "Não identificado", cor: "#9aa3b8" },
];
const COR_CHEGADAS = "#0040ce";

const num = (v) => Number(v || 0).toLocaleString("pt-BR");
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const ddmm = (dia) => (dia ? `${dia.slice(8, 10)}/${dia.slice(5, 7)}` : "");
function haQuanto(min) {
  if (min == null) return "nenhum registro ainda";
  if (min < 1) return "agora mesmo";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  return h < 24 ? `há ${h} h` : `há ${Math.round(h / 24)} dia(s)`;
}

function Kpi({ Icone, rotulo, valor, detalhe, progresso }) {
  return (
    <div className="jr-card flex min-w-0 flex-col p-4">
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#e9effc] text-royal">
        <Icone className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
      </span>
      <span className="mt-3 block font-heading text-[1.8rem] font-extrabold leading-none text-navy">{valor}</span>
      <span className="mt-1.5 block text-[0.88rem] font-semibold leading-snug text-navy">{rotulo}</span>
      {detalhe && <span className="mt-0.5 block text-[0.78rem] leading-snug text-tinta-suave">{detalhe}</span>}
      {progresso != null && (
        <span className="mt-2 block h-1.5 w-full overflow-hidden rounded-full bg-[#edf1fa]" aria-hidden="true">
          <span className="block h-full rounded-full bg-[#1f9d55]" style={{ width: `${Math.min(100, progresso)}%` }} />
        </span>
      )}
    </div>
  );
}

function TooltipChegadas({ active, payload }) {
  if (!active || !payload?.length) return null;
  const f = payload[0].payload;
  return (
    <div className="rounded-lg border border-linea bg-white px-3 py-2 text-[0.82rem] shadow-lg">
      <p className="m-0 mb-1 font-bold text-navy">{f.faixa} – {f.ate}</p>
      <p className="m-0 text-tinta">
        <strong className="text-navy">{num(f.presencas)}</strong> {f.presencas === 1 ? "presença registrada" : "presenças registradas"}
      </p>
    </div>
  );
}

function Chegadas({ dia }) {
  const [tabela, setTabela] = useState(false);
  const faixas = dia?.faixas || [];
  const pico = faixas.reduce((m, f) => (f.presencas > (m?.presencas || 0) ? f : m), null);
  return (
    <section className="jr-card flex min-w-0 flex-col p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-heading text-[1.05rem] font-extrabold text-navy">Chegadas por horário</h3>
          <p className="jr-legenda mt-0.5">
            Presenças registradas a cada 15 minutos (horário de Brasília).
            {pico && <> Pico: <strong className="text-navy">{pico.faixa}–{pico.ate}</strong>, com {num(pico.presencas)}.</>}
          </p>
        </div>
        {faixas.length > 0 && (
          <button
            type="button"
            onClick={() => setTabela((v) => !v)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-linea px-3 text-[0.85rem] font-semibold text-royal hover:bg-fundo"
          >
            <Table2 className="h-4 w-4" aria-hidden="true" />
            {tabela ? "Ver gráfico" : "Ver tabela"}
          </button>
        )}
      </div>
      {faixas.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-linea p-6 text-center text-[0.9rem] text-tinta-suave">
          Nenhuma presença registrada neste dia ainda.
        </p>
      ) : tabela ? (
        <div className="mt-4 max-h-[18rem] overflow-auto rounded-lg border border-linea">
          <table className="w-full text-left text-[0.88rem]">
            <thead className="sticky top-0 bg-navy text-[0.78rem] uppercase tracking-wide text-white">
              <tr><th className="px-3 py-2">Horário</th><th className="px-3 py-2 text-right">Presenças</th></tr>
            </thead>
            <tbody>
              {faixas.map((f) => (
                <tr key={f.faixa} className="border-t border-linea">
                  <td className="px-3 py-1.5 font-semibold text-navy">{f.faixa} – {f.ate}</td>
                  <td className="px-3 py-1.5 text-right">{num(f.presencas)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-4 h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={faixas} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barCategoryGap="12%">
              <CartesianGrid vertical={false} stroke="#e3e8f4" />
              <XAxis dataKey="faixa" tick={{ fontSize: 12, fill: "#5b6480" }} tickLine={false} axisLine={{ stroke: "#c9d1e4" }} minTickGap={10} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#5b6480" }} tickLine={false} axisLine={false} width={44} />
              <Tooltip content={<TooltipChegadas />} cursor={{ fill: "rgba(1,28,99,0.06)" }} />
              <Bar dataKey="presencas" name="Presenças" fill={COR_CHEGADAS} radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

function TiposRegistro({ metodos, total }) {
  const tipos = TIPOS.filter((t) => metodos[t.chave]);
  return (
    <section className="jr-card flex min-w-0 flex-col p-5">
      <h3 className="font-heading text-[1.05rem] font-extrabold text-navy">Como a presença foi registrada</h3>
      <p className="jr-legenda mt-0.5">{num(total)} registros no total.</p>
      <div className="mt-4 flex h-3 w-full gap-[2px] overflow-hidden rounded-full bg-[#edf1fa]" aria-hidden="true">
        {tipos.map((t) => (
          <span key={t.chave || "nd"} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${pct(metodos[t.chave], total)}%`, background: t.cor }} />
        ))}
      </div>
      <ul className="m-0 mt-4 flex list-none flex-1 flex-col justify-center gap-2.5 p-0">
        {tipos.map((t) => (
          <li key={t.chave || "nd"} className="flex items-center justify-between gap-3 text-[0.88rem]">
            <span className="flex min-w-0 items-center gap-2 text-tinta">
              <span className="h-2.5 w-2.5 flex-none rounded-sm" style={{ background: t.cor }} aria-hidden="true" />
              {t.rotulo}
            </span>
            <span className="flex-none text-right">
              <strong className="text-navy">{num(metodos[t.chave])}</strong>
              <span className="ml-1.5 text-[0.78rem] text-tinta-suave">{pct(metodos[t.chave], total)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Atividades({ atividades }) {
  const maior = Math.max(1, ...atividades.map((a) => a.pessoas));
  return (
    <section className="jr-card flex min-w-0 flex-col p-5">
      <h3 className="font-heading text-[1.05rem] font-extrabold text-navy">Presentes por atividade</h3>
      <p className="jr-legenda mt-0.5">Pessoas diferentes com presença em cada atividade.</p>
      <ul className="m-0 mt-3.5 flex list-none flex-1 flex-col justify-center gap-3 p-0">
        {atividades.map((a) => (
          <li key={a.id} className="min-w-0">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 text-[0.86rem] font-semibold leading-snug text-navy">
                {a.titulo} <span className="font-normal text-tinta-suave">· {ddmm(a.data)}</span>
              </span>
              <span className="flex-none font-heading text-[0.95rem] font-extrabold leading-none text-navy">{num(a.pessoas)}</span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#edf1fa]" aria-hidden="true">
              <div className="h-full rounded-full" style={{ width: `${(a.pessoas / maior) * 100}%`, background: COR_CHEGADAS }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Monitores({ monitores }) {
  return (
    <section className="jr-card flex min-w-0 flex-col p-5">
      <h3 className="font-heading text-[1.05rem] font-extrabold text-navy">Quem mais registrou</h3>
      <p className="jr-legenda mt-0.5">Monitores e equipe, com o total e quantos foram hoje.</p>
      {monitores.length === 0 ? (
        <p className="mt-3 text-[0.9rem] text-tinta-suave">Ninguém registrou presença ainda.</p>
      ) : (
        <ol className="m-0 mt-3 flex list-none flex-1 flex-col justify-center gap-1.5 p-0">
          {monitores.map((m, i) => (
            <li key={`${m.nome}-${i}`} className="flex items-center gap-3 rounded-lg px-2 py-1.5 odd:bg-[#f6f8fd]">
              <span className="w-5 flex-none text-right font-heading text-[0.8rem] font-extrabold text-tinta-suave">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate text-[0.88rem] font-semibold text-navy" title={m.nome}>{m.nome}</span>
              <span className="flex-none text-right leading-tight">
                <strong className="block text-[0.95rem] text-navy">{num(m.total)}</strong>
                {m.hoje > 0 && m.hoje !== m.total && <span className="block text-[0.7rem] text-tinta-suave">{num(m.hoje)} hoje</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

// Seção de presenças da aba Métricas (dados de resumoPresencas, em fn-metricas).
export default function PresencasMetricas({ presencas: p, hoje }) {
  const dias = p.dias || [];
  const padrao = dias.find((d) => d.dia === hoje)?.dia || [...dias].reverse().find((d) => d.registros)?.dia || dias[0]?.dia;
  const [diaSel, setDiaSel] = useState(padrao);
  const dia = dias.find((d) => d.dia === diaSel) || dias[0];
  const recente = p.ultima_ha_min != null && p.ultima_ha_min < 5;

  return (
    <SecaoMetricas
      id="presencas"
      numero="1"
      Icone={UserRoundCheck}
      titulo="Presenças"
      descricao={
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
            {recente && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1f9d55] opacity-60" />}
            <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${recente ? "bg-[#1f9d55]" : "bg-[#9aa3b8]"}`} />
          </span>
          Último registro {haQuanto(p.ultima_ha_min)} · quem já chegou, por horário, atividade e tipo de registro.
        </span>
      }
      extra={
        dias.length > 1 && (
          <div role="tablist" aria-label="Dia do evento" className="inline-flex rounded-xl border border-linea bg-white p-1">
            {dias.map((d) => (
              <button
                key={d.dia}
                type="button"
                role="tab"
                aria-selected={d.dia === dia?.dia}
                onClick={() => setDiaSel(d.dia)}
                className={`min-h-9 rounded-lg px-3 text-[0.85rem] font-bold ${d.dia === dia?.dia ? "bg-navy text-white" : "text-tinta hover:bg-fundo"}`}
              >
                {d.curto}
                <span className={`ml-1.5 text-[0.75rem] font-semibold ${d.dia === dia?.dia ? "text-amarelo" : "text-tinta-suave"}`}>{num(d.pessoas)}</span>
              </button>
            ))}
          </div>
        )
      }
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <Kpi
          Icone={UserRoundCheck}
          rotulo="Pessoas presentes"
          valor={num(p.pessoas)}
          detalhe={`${pct(p.pessoas, p.inscritos)}% dos ${num(p.inscritos)} inscritos · ${num(p.total_registros)} registros`}
          progresso={pct(p.pessoas, p.inscritos)}
        />
        <Kpi Icone={CalendarCheck} rotulo={`Presentes em ${dia?.curto || "—"}`} valor={num(dia?.pessoas)} detalhe={`${num(dia?.registros)} registros no dia`} />
        <Kpi
          Icone={Presentation}
          rotulo={`Apresentadores de ${dia?.curto || "—"}`}
          valor={`${num(dia?.apresentadores_presentes)}/${num(dia?.apresentadores_previstos)}`}
          detalhe={`${pct(dia?.apresentadores_presentes, dia?.apresentadores_previstos)}% com trabalho no dia já chegaram`}
          progresso={pct(dia?.apresentadores_presentes, dia?.apresentadores_previstos)}
        />
        <Kpi
          Icone={ClipboardCheck}
          rotulo={`Trabalhos com ficha · ${dia?.longo || dia?.curto || "—"}`}
          valor={`${num(dia?.trabalhos_avaliados)}/${num(dia?.apresentadores_previstos)}`}
          detalhe={`${pct(dia?.trabalhos_avaliados, dia?.apresentadores_previstos)}% dos trabalhos do dia já têm ficha de avaliação`}
          progresso={pct(dia?.trabalhos_avaliados, dia?.apresentadores_previstos)}
        />
        <Kpi Icone={Ear} rotulo="Ouvintes presentes" valor={num(p.ouvintes)} detalhe={`e ${num(p.apresentadores)} apresentadores no total`} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-stretch gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Chegadas key={dia?.dia} dia={dia} />
        <TiposRegistro metodos={p.metodos} total={p.total_registros} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-stretch gap-4 lg:grid-cols-2">
        <Atividades atividades={p.atividades} />
        <Monitores monitores={p.monitores} />
      </div>
    </SecaoMetricas>
  );
}