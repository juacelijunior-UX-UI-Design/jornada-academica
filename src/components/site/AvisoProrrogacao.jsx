import { Megaphone } from "lucide-react";

// Prazos prorrogados (horário de Brasília). Cada linha some sozinha quando o prazo passa.
const PRAZOS = [
  { rotulo: "Submissão de trabalhos", ate: "02/12/2026, às 23:59", fim: "2026-12-03T00:00:00-03:00" },
  { rotulo: "Participantes (ouvintes)", ate: "09/12/2026, às 08:00", fim: "2026-12-09T08:00:00-03:00" },
];

// Aviso de inscrições prorrogadas. `escuro` para fundo azul (hero), padrão para fundo claro.
export default function AvisoProrrogacao({ escuro = false, className = "" }) {
  const agora = Date.now();
  const ativos = PRAZOS.filter((p) => agora < new Date(p.fim).getTime());
  if (!ativos.length) return null;

  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-xl border-2 border-amarelo px-4 py-3.5 ${
        escuro ? "bg-amarelo/10 text-white" : "bg-[#fff8db] text-tinta"
      } ${className}`}
    >
      <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-amarelo text-navy">
        <Megaphone className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <strong className={`block font-heading text-[1.05rem] font-extrabold ${escuro ? "text-amarelo" : "text-navy"}`}>
          Inscrições prorrogadas!
        </strong>
        <ul className="m-0 mt-1 list-none space-y-0.5 p-0 text-[0.94rem] leading-snug">
          {ativos.map((p) => (
            <li key={p.rotulo}>
              {p.rotulo}: <strong className={escuro ? "text-white" : "text-navy"}>até {p.ate}</strong>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
