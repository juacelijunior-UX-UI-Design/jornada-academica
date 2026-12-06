import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { FileSpreadsheet } from "lucide-react";
import PainelCabecalho from "@/components/painel/PainelCabecalho";
import FichasPainel from "@/components/painel/FichasPainel";

export const Route = createFileRoute("/_authed/painel/fichas")({
  head: () => ({ meta: [{ title: "Fichas de avaliação | Painel da Jornada" }] }),
  validateSearch: (search) => ({ trabalho: typeof search.trabalho === "string" && search.trabalho ? search.trabalho : undefined }),
  component: FichasPage,
});

function FichasPage() {
  const { trabalho } = Route.useSearch();
  const navigate = useNavigate({ from: "/painel/fichas" });
  return (
    <>
      <PainelCabecalho
        Icone={FileSpreadsheet}
        titulo="Fichas de avaliação"
        descricao="Escolha o trabalho, dê uma nota de 0 a 10 em cada critério e o total é somado automaticamente. A ficha é salva sozinha enquanto você preenche."
      />
      <FichasPainel trabalho={trabalho} onSelecionar={(id) => navigate({ search: { trabalho: id } })} />
    </>
  );
}
