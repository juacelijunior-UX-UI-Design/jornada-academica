import { useEffect } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, UserPlus } from "lucide-react";
import { useAcesso } from "@/hooks/useAcesso";

// Páginas onde a pessoa já está se inscrevendo (o aviso só atrapalharia).
const OCULTAR_EM = ["/inscricao", "/minha-inscricao", "/monitores", "/checkin"];

// Quem cria conta pelo botão "Entrar" volta para o início sem inscrição: este aviso mostra o próximo passo.
export default function AvisoSemInscricao() {
  const { semInscricao } = useAcesso();
  const { pathname } = useLocation();
  const qc = useQueryClient();
  const oculto = OCULTAR_EM.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  // Ao mudar de página, confere de novo (a pessoa pode ter acabado de se inscrever).
  useEffect(() => {
    if (semInscricao) qc.invalidateQueries({ queryKey: ["acesso"] });
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!semInscricao || oculto) return null;
  return (
    <div className="border-b border-[#e9c64a] bg-[#fff6d6]" role="status">
      <div className="jr-container flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="m-0 flex items-start gap-3 text-[0.95rem] leading-snug text-navy">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-amarelo" aria-hidden="true">
            <UserPlus className="h-[18px] w-[18px]" />
          </span>
          <span>
            <strong className="block font-heading text-[1rem] font-extrabold">Sua conta está criada, mas falta a inscrição!</strong>
            Criar a conta não inscreve você na Jornada. Faça a inscrição para garantir sua vaga e seu certificado.
          </span>
        </p>
        <Link
          to="/inscricao"
          className="jr-botao jr-botao-primario flex-none justify-center no-underline max-sm:w-full"
        >
          Fazer minha inscrição
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
