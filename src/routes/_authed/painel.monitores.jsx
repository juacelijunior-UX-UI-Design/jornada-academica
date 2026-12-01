import { createFileRoute } from "@tanstack/react-router";
import { BadgeCheck } from "lucide-react";
import PainelCabecalho from "@/components/painel/PainelCabecalho";
import ValidacaoMonitores from "@/components/painel/ValidacaoMonitores";

export const Route = createFileRoute("/_authed/painel/monitores")({
  head: () => ({ meta: [{ title: "Validação de monitores | Painel da Jornada" }] }),
  component: MonitoresPage,
});

function MonitoresPage() {
  return (
    <>
      <PainelCabecalho
        Icone={BadgeCheck}
        titulo="Validação de monitores"
        descricao="Confirme quais monitores prestaram serviço. Os confirmados recebem o certificado de Organização do evento (25 horas)."
      />
      <ValidacaoMonitores />
    </>
  );
}
