import { useState } from "react";
import { Award, Download, FileCheck2, Table2 } from "lucide-react";
import SecaoMetricas from "@/components/painel/SecaoMetricas";

// Emitidos (código gerado na consulta) x baixados (PDF gerado no site), sobre o total de certificados do evento.
const COR = { emitidos: "#0040ce", baixados: "#e0a100" };
const num = (v) => Number(v || 0).toLocaleString("pt-BR");
const pct = (parte, total) => (total ? (parte / total) * 100 : 0);
const pctTexto = (p) => `${p.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

function Barra({ valor, cor, rotulo }) {
  return (
    <div
      className="h-2.5 w-full overflow-hidden rounded-full bg-[#e3e8f4]"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(valor)}
      aria-label={rotulo}
    >
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.min(100, valor)}%`, background: cor }} />
    </div>
  );
}

function Destaque({ Icone, titulo, parte, total, cor, detalhe }) {
  const p = pct(parte, total);
  return (
    <div className="jr-card min-w-0 p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 text-[0.95rem] font-bold text-navy">
          <span className="inline-block h-3 w-3 flex-none rounded-sm" style={{ background: cor }} aria-hidden="true" />
          <Icone className="h-4 w-4 flex-none text-royal" aria-hidden="true" />
          {titulo}
        </span>
      </div>
      <span className="mt-3 block font-heading text-[2.4rem] font-extrabold leading-none text-navy">{pctTexto(p)}</span>
      <p className="m-0 mt-1.5 text-[0.88rem] text-tinta">
        <strong className="text-navy">{num(parte)}</strong> de <strong className="text-navy">{num(total)}</strong> certificados do evento
      </p>
      <div className="mt-3">
        <Barra valor={p} cor={cor} rotulo={`${titulo}: ${Math.round(p)}%`} />
      </div>
      {detalhe && <p className="m-0 mt-2 text-[0.78rem] text-tinta-suave">{detalhe}</p>}
    </div>
  );
}

export default function CertificadosMetricas({ certificados: c }) {
  const [tabela, setTabela] = useState(false);
  return (
    <SecaoMetricas
      id="certificados"
      numero="1"
      Icone={Award}
      titulo="Certificados"
      descricao="Quantos certificados já foram emitidos e baixados, sobre o total de pessoas com direito a certificado."
      extra={
        <button
          type="button"
          onClick={() => setTabela((v) => !v)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-linea px-3 text-[0.85rem] font-semibold text-royal hover:bg-fundo"
        >
          <Table2 className="h-4 w-4" aria-hidden="true" />
          {tabela ? "Ver barras" : "Ver tabela"}
        </button>
      }
    >
      <section aria-label="Certificados emitidos e baixados" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Destaque
          Icone={FileCheck2}
          titulo="Emitidos"
          parte={c.emitidos}
          total={c.total}
          cor={COR.emitidos}
          detalhe="Emitido = a pessoa consultou no site e o certificado recebeu o código de autenticidade."
        />
        <Destaque
          Icone={Download}
          titulo="Baixados"
          parte={c.baixados}
          total={c.total}
          cor={COR.baixados}
          detalhe={`Baixado = PDF gerado no site${c.hoje_baixados ? ` · ${num(c.hoje_baixados)} hoje` : ""}${c.downloads > c.baixados ? ` · ${num(c.downloads)} downloads ao todo` : ""}.`}
        />
      </section>

      <section className="jr-card min-w-0 p-5" aria-label="Certificados por tipo">
        <h2 className="font-heading text-[1.1rem] font-extrabold text-navy">Por tipo de certificado</h2>
        <p className="jr-legenda mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: COR.emitidos }} aria-hidden="true" /> Emitidos
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: COR.baixados }} aria-hidden="true" /> Baixados
          </span>
          <span>sobre o total de cada tipo</span>
        </p>
        {tabela ? (
          <div className="mt-4 overflow-auto rounded-lg border border-linea">
            <table className="w-full text-left text-[0.88rem]">
              <thead className="bg-navy text-[0.78rem] uppercase tracking-wide text-white">
                <tr>
                  <th className="px-3 py-2">Tipo</th>
                  <th className="px-3 py-2 text-right">Total</th>
                  <th className="px-3 py-2 text-right">Emitidos</th>
                  <th className="px-3 py-2 text-right">Baixados</th>
                </tr>
              </thead>
              <tbody>
                {[...c.grupos, { rotulo: "Total", total: c.total, emitidos: c.emitidos, baixados: c.baixados }].map((g) => (
                  <tr key={g.rotulo} className={`border-t border-linea ${g.rotulo === "Total" ? "font-bold" : ""}`}>
                    <td className="px-3 py-1.5 font-semibold text-navy">{g.rotulo}</td>
                    <td className="px-3 py-1.5 text-right">{num(g.total)}</td>
                    <td className="px-3 py-1.5 text-right">{num(g.emitidos)} ({pctTexto(pct(g.emitidos, g.total))})</td>
                    <td className="px-3 py-1.5 text-right">{num(g.baixados)} ({pctTexto(pct(g.baixados, g.total))})</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="m-0 mt-4 grid list-none gap-3 p-0 md:grid-cols-3">
            {c.grupos.map((g) => {
              const pe = pct(g.emitidos, g.total);
              const pb = pct(g.baixados, g.total);
              return (
                <li key={g.rotulo} className="min-w-0 rounded-xl border border-linea px-4 py-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[0.95rem] font-bold text-navy">{g.rotulo}</span>
                    <span className="flex-none text-[0.8rem] text-tinta-suave">{num(g.total)} no total</span>
                  </div>
                  <div className="mt-2.5 flex items-baseline justify-between text-[0.82rem] text-tinta">
                    <span>Emitidos</span>
                    <span><strong className="text-navy">{pctTexto(pe)}</strong> · {num(g.emitidos)}</span>
                  </div>
                  <div className="mt-1"><Barra valor={pe} cor={COR.emitidos} rotulo={`${g.rotulo}, emitidos: ${Math.round(pe)}%`} /></div>
                  <div className="mt-2 flex items-baseline justify-between text-[0.82rem] text-tinta">
                    <span>Baixados</span>
                    <span><strong className="text-navy">{pctTexto(pb)}</strong> · {num(g.baixados)}</span>
                  </div>
                  <div className="mt-1"><Barra valor={pb} cor={COR.baixados} rotulo={`${g.rotulo}, baixados: ${Math.round(pb)}%`} /></div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="m-0 mt-3 text-[0.76rem] text-tinta-suave">
          Downloads contam a partir de 14/12, quando o registro foi ativado; quem baixou antes aparece só como emitido.
        </p>
      </section>
    </SecaoMetricas>
  );
}
