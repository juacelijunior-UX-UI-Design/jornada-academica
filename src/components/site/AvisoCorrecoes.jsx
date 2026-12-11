import { Link, useLocation } from "@tanstack/react-router";
import { ArrowRight, FilePen } from "lucide-react";
import { PRAZO_CORRECOES, correcoesAbertas } from "@/lib/evento";

const PRAZO_BR = PRAZO_CORRECOES.split("-").reverse().join("/");
// Na própria Minha inscrição o cartão de correção já está na tela.
const OCULTAR_EM = ["/minha-inscricao"];

// Faixa em todo o site enquanto os pedidos de correção do trabalho estão abertos. Some sozinha depois do prazo.
export default function AvisoCorrecoes() {
  const { pathname } = useLocation();
  if (!correcoesAbertas() || OCULTAR_EM.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  return (
    <div className="border-b-4 border-amarelo bg-navy" role="status">
      <div className="jr-container flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="m-0 flex items-start gap-3 text-[0.95rem] leading-snug text-white">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-amarelo text-navy" aria-hidden="true">
            <FilePen className="h-[18px] w-[18px]" />
          </span>
          <span>
            <strong className="block font-heading text-[1rem] font-extrabold text-amarelo">
              Correção dos trabalhos aberta até {PRAZO_BR}, às 23:59
            </strong>
            Apresentou trabalho? Confira o título, o seu nome e os coautores e peça a correção antes da emissão do certificado.
          </span>
        </p>
        <Link
          to="/minha-inscricao"
          className="jr-botao flex-none justify-center bg-amarelo font-bold text-navy no-underline hover:brightness-95 max-sm:w-full"
        >
          Solicitar correção
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
