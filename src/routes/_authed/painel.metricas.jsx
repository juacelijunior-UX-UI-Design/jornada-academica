import { createFileRoute } from "@tanstack/react-router";
import { BarChart3 } from "lucide-react";
import PainelCabecalho from "@/components/painel/PainelCabecalho";
import MetricasPainel from "@/components/painel/MetricasPainel";

export const Route = createFileRoute("/_authed/painel/metricas")({
  head: () => ({ meta: [{ title: "Métricas | Painel da Jornada" }] }),
  component: MetricasPage,
});

function MetricasPage() {
  return (
    <>
      <PainelCabecalho
        Icone={BarChart3}
        titulo="Métricas"
        descricao="Em três partes: presenças do evento, inscrições por dia e avaliação dos trabalhos."
      />
      <MetricasPainel />
    </>
  );
}