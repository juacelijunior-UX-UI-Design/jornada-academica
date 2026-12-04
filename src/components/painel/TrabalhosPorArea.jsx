import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const COR = { aprovados: "#1f9d55", aguardando: "#9aa3b8", negados: "#d92d20" };
const SITUACOES = [
  { chave: "aprovados", rotulo: "Aprovados" },
  { chave: "aguardando", rotulo: "Aguardando" },
  { chave: "negados", rotulo: "Negados" },
];

const num = (v) => Number(v || 0).toLocaleString("pt-BR");
const legendaTexto = (valor) => <span style={{ color: "#1a1f36" }}>{valor}</span>;

function CaixaTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s, p) => s + Number(p.value || 0), 0);
  return (
    <div className="rounded-lg border border-linea bg-white px-3 py-2 text-[0.82rem] shadow-lg">
      <p className="m-0 mb-1 font-bold text-navy">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="m-0 flex items-center gap-2 text-tinta">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} aria-hidden="true" />
          {p.name}: <strong className="text-navy">{num(p.value)}</strong>
        </p>
      ))}
      <p className="m-0 mt-1 border-t border-linea pt-1 text-tinta-suave">
        Total: <strong className="text-navy">{num(total)}</strong>
      </p>
    </div>
  );
}

// Legenda compacta: vale para a lista (celular) e para o gráfico (computador).
function Legenda() {
  return (
    <ul className="m-0 flex list-none flex-wrap items-center gap-x-3 gap-y-1 p-0 text-[0.74rem] text-tinta-suave">
      {SITUACOES.map((s) => (
        <li key={s.chave} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 flex-none rounded-sm" style={{ background: COR[s.chave] }} aria-hidden="true" />
          {s.rotulo}
        </li>
      ))}
    </ul>
  );
}

// Celular: uma linha por curso, com a barra proporcional ao maior curso — sem rótulos apertados.
function ListaAreas({ areas, maior }) {
  return (
    <ul className="m-0 mt-3.5 list-none space-y-3 p-0">
      {areas.map((a) => (
        <li key={a.area} className="min-w-0">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 text-[0.86rem] font-semibold leading-snug text-navy">{a.area}</span>
            <span className="flex-none font-heading text-[0.9rem] font-extrabold leading-none text-navy">
              {num(a.total)}
            </span>
          </div>
          <div className="mt-1.5 flex h-2 w-full overflow-hidden rounded-full bg-[#edf1fa]">
            {SITUACOES.map((s) => {
              const valor = Number(a[s.chave] || 0);
              if (!valor) return null;
              return (
                <span
                  key={s.chave}
                  title={`${s.rotulo}: ${num(valor)}`}
                  style={{ width: `${(valor / maior) * 100}%`, background: COR[s.chave] }}
                  aria-hidden="true"
                />
              );
            })}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function TrabalhosPorArea({ areas }) {
  const ordenadas = [...(areas || [])].sort((a, b) => b.total - a.total || a.area.localeCompare(b.area, "pt-BR"));
  const maior = Math.max(1, ...ordenadas.map((a) => Number(a.total || 0)));
  const altura = Math.max(220, ordenadas.length * 34 + 60);

  return (
    <section className="jr-card min-w-0 p-5">
      <div className="min-w-0">
        <h2 className="font-heading text-[1.1rem] font-extrabold text-navy">Trabalhos por área</h2>
        <p className="jr-legenda mt-0.5">Submissões de cada curso e a situação da avaliação.</p>
      </div>

      <div className="mt-3 md:hidden">
        <Legenda />
        <ListaAreas areas={ordenadas} maior={maior} />
      </div>

      <div className="mt-3 hidden w-full md:block" style={{ height: altura }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={ordenadas} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 0 }} barCategoryGap="22%">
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
  );
}