import { Award, ClipboardCheck, RefreshCw, UserRoundCheck, Users } from "lucide-react";

// Atalhos para as partes da aba Métricas (a página é longa: cada atalho rola até a sua parte).
const PARTES = [
  { id: "certificados", rotulo: "Certificados", Icone: Award },
  { id: "presencas", rotulo: "Presenças", Icone: UserRoundCheck },
  { id: "inscricoes", rotulo: "Inscrições", Icone: Users },
  { id: "avaliacao", rotulo: "Avaliação", Icone: ClipboardCheck },
];

export default function MetricasNav({ atualizadoEm, atualizando }) {
  return (
    <div className="jr-card min-w-0 px-2.5 py-2">
      <nav aria-label="Ir para uma parte das métricas" className="grid min-w-0 grid-cols-2 gap-1.5 sm:grid-cols-4">
        {PARTES.map(({ id, rotulo, Icone }) => (
          <a
            key={id}
            href={`#${id}`}
            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-linea px-2 text-[0.82rem] font-semibold text-navy no-underline transition hover:border-royal hover:bg-[#eef3ff]"
          >
            <Icone className="h-4 w-4 flex-none text-royal" aria-hidden="true" />
            {rotulo}
          </a>
        ))}
      </nav>
      <p className="m-0 mt-1.5 flex items-center justify-center gap-1.5 text-[0.72rem] text-tinta-suave">
        <RefreshCw className={`h-3.5 w-3.5 flex-none ${atualizando ? "animate-spin text-royal" : ""}`} aria-hidden="true" />
        Atualiza a cada 15 s · última às{" "}
        {new Date(atualizadoEm).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo" })}
      </p>
    </div>
  );
}