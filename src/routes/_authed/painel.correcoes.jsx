import { createFileRoute } from "@tanstack/react-router";
import { FilePen } from "lucide-react";
import PainelCabecalho from "@/components/painel/PainelCabecalho";
import CorrecoesPainel from "@/components/painel/CorrecoesPainel";

export const Route = createFileRoute("/_authed/painel/correcoes")({
  head: () => ({ meta: [{ title: "Correções de trabalhos | Painel da Jornada" }] }),
  component: CorrecoesPage,
});

function CorrecoesPage() {
  return (
    <>
      <PainelCabecalho
        Icone={FilePen}
        titulo="Correções de trabalhos"
        descricao="Quem submeteu trabalho pede na página Correção do trabalho (com e-mail e CPF, sem senha) para corrigir o título, o nome do apresentador ou os coautores. Ao aprovar, a inscrição é atualizada e o certificado já sai com os dados novos."
      />
      <CorrecoesPainel />
    </>
  );
}
