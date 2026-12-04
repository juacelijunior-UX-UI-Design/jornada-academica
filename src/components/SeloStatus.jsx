import { CheckCircle2, Clock, Minus, XCircle } from "lucide-react";

// Selos de situação no mesmo padrão dos cartões: fundo claro da cor e ícone dentro de uma bolinha cheia.
export const SITUACOES = {
  aprovado: {
    classe: "border-[#a8dcbc] bg-[#e8f6ee] text-[#166b3b]",
    icone: "bg-[#166b3b] text-white",
    Icone: CheckCircle2,
  },
  pendente: {
    classe: "border-[#f3d27a] bg-[#fff6d9] text-[#7a5800]",
    icone: "bg-[#7a5800] text-white",
    Icone: Clock,
  },
  negado: {
    classe: "border-[#f3b7bd] bg-[#fdecee] text-[#c81d28]",
    icone: "bg-[#c81d28] text-white",
    Icone: XCircle,
  },
  neutro: {
    classe: "border-[#c5cde0] bg-[#eef1f8] text-tinta-suave",
    icone: "bg-[#5b6480] text-white",
    Icone: Minus,
  },
};

export default function SeloStatus({ situacao = "pendente", texto, Icone, className = "" }) {
  const s = SITUACOES[situacao] || SITUACOES.pendente;
  const IconeFinal = Icone || s.Icone;
  return (
    <span className={`jr-selo whitespace-normal ${s.classe} ${className}`}>
      <span className={`grid h-5 w-5 flex-none place-items-center rounded-full ${s.icone}`} aria-hidden="true">
        <IconeFinal className="h-3 w-3" />
      </span>
      {texto ?? situacao}
    </span>
  );
}