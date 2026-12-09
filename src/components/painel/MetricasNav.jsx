import { ClipboardCheck, RefreshCw, UserRoundCheck, Users } from "lucide-react";

// Atalhos para as partes da aba Métricas (a página é longa: cada atalho rola até a sua parte).
const PARTES = [
  { id: "presencas", rotulo: "Presenças", detalhe: "Chegadas e registros do dia", Icone: UserRoundCheck },
  { id: "inscricoes", rotulo: "Inscrições", detalhe: "Totais e inscrições por dia", Icone: Users },
  { id: "avaliacao", rotulo: "Avaliação", detalhe: "Trabalhos e professores", Icone: ClipboardCheck },
];

export default function MetricasNav({ atualizadoEm, atualizando }) {
  return (
    <div className="jr-card min-w-0 p-3 sm:p-4">
      <p className="m-0 flex items-center gap-2 text-[0.82rem] text-tinta-suave">
        <RefreshCw className={`h-3.5 w-3.5 ${atualizando ? "animate-spin text-royal" : ""}`} aria-hidden="true" />
        Atualiza sozinho a cada 15 segundos · última às{" "}
        {new Date(atualizadoEm).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo" })}
      </p>
      <nav aria-label="Ir para uma parte das métricas" className="mt-3 grid gap-2 sm:grid-cols-3">
        {PARTES.map(({ id, rotulo, detalhe, Icone }) => (
          <a
            key={id}
            href={`#${id}`}
            className="flex items-center gap-2.5 rounded-lg border border-linea bg-white px-3 py-2.5 text-navy no-underline transition hover:border-royal hover:bg-[#eef3ff]"
          >
            <span className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-[#e9effc] text-royal">
              <Icone className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-[0.92rem] font-bold leading-tight">{rotulo}</span>
              <span className="block truncate text-[0.76rem] leading-tight text-tinta-suave">{detalhe}</span>
            </span>
          </a>
        ))}
      </nav>
    </div>
  );
}