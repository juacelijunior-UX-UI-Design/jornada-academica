import { createFileRoute } from "@tanstack/react-router";
import { BadgeCheck } from "lucide-react";
import PainelCabecalho from "@/components/painel/PainelCabecalho";
import { useQueryClient } from "@tanstack/react-query";
import ValidacaoMonitores from "@/components/painel/ValidacaoMonitores";
import SolicitacoesCheckin from "@/components/painel/SolicitacoesCheckin";

export const Route = createFileRoute("/_authed/painel/monitores")({
  head: () => ({ meta: [{ title: "Validação de monitores | Painel da Jornada" }] }),
  component: MonitoresPage,
});

function MonitoresPage() {
  const queryClient = useQueryClient();
  return (
    <>
      <PainelCabecalho
        Icone={BadgeCheck}
        titulo="Monitores"
        descricao="Aprove os pedidos para ser monitor e confirme quem prestou serviço no evento. Os confirmados recebem o certificado de Organização do evento (25 horas)."
      />
      <div className="space-y-6">
        {/* 1. Pedidos para ser monitor (aprovado vira Monitor de Frequência) */}
        <SolicitacoesCheckin onAtualizar={() => queryClient.invalidateQueries({ queryKey: ["servico-monitores"] })} />
        {/* 2. Depois do evento: quem prestou serviço recebe o certificado de organização */}
        <ValidacaoMonitores />
      </div>
    </>
  );
}
