import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileSpreadsheet, ListChecks, Trophy } from "lucide-react";
import PainelCabecalho from "@/components/painel/PainelCabecalho";
import FichasPainel from "@/components/painel/FichasPainel";
import RankingFichas from "@/components/painel/RankingFichas";
import { meuAcesso } from "@/lib/fn-equipe";
import { PERFIS_GESTAO } from "@/lib/perfis";

const texto = (v, max) => (typeof v === "string" && v ? v.slice(0, max) : undefined);

export const Route = createFileRoute("/_authed/painel/fichas")({
  head: () => ({ meta: [{ title: "Fichas de avaliação | Painel da Jornada" }] }),
  validateSearch: (search) => ({
    aba: search.aba === "ranking" ? "ranking" : undefined,
    trabalho: texto(search.trabalho, 100),
    avaliador: texto(search.avaliador, 160),
    avaliador_nome: texto(search.avaliador_nome, 120),
  }),
  component: FichasPage,
});

function FichasPage() {
  const busca = Route.useSearch();
  const navigate = useNavigate({ from: "/painel/fichas" });
  const acesso = useServerFn(meuAcesso);
  const { data: ac } = useQuery({ queryKey: ["meu-acesso"], queryFn: () => acesso(), staleTime: 60000 });
  const gestao = PERFIS_GESTAO.includes(ac?.perfil);
  const aba = gestao && busca.aba === "ranking" ? "ranking" : "fichas";
  const ir = (mudancas) => navigate({ search: (s) => ({ ...s, ...mudancas }) });

  return (
    <>
      <PainelCabecalho
        Icone={FileSpreadsheet}
        titulo="Fichas de avaliação"
        descricao={
          aba === "ranking"
            ? "Ranking dos trabalhos pela média das fichas de avaliação, para indicar quem pode ser premiado."
            : "Uma ficha por trabalho, já com título e modalidade. Dê a nota de 0 a 10 em cada critério: o total é somado automaticamente e a ficha é salva sozinha."
        }
      >
      {gestao && (
          <div className="inline-flex rounded-xl border border-linea bg-white p-1 shadow-sm print:hidden" role="tablist" aria-label="Fichas ou ranking">
            {[
              { id: "fichas", rotulo: "Fichas", Icone: ListChecks },
              { id: "ranking", rotulo: "Ranking", Icone: Trophy },
            ].map(({ id, rotulo, Icone }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={aba === id}
                onClick={() => ir({ aba: id === "ranking" ? "ranking" : undefined })}
                className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-[0.92rem] font-bold transition-colors ${
                  aba === id ? "bg-navy text-white" : "text-tinta-suave hover:text-navy"
                }`}
              >
                <Icone className="h-4 w-4" aria-hidden="true" />
                {rotulo}
              </button>
            ))}
          </div>
        )}
      </PainelCabecalho>
      {aba === "ranking" ? (
        <RankingFichas />
      ) : (
        <FichasPainel
          trabalho={busca.trabalho}
          avaliadorChave={busca.avaliador}
          avaliadorNome={busca.avaliador_nome}
          onSelecionar={(id) => ir({ trabalho: id })}
          onTrocarAvaliador={(a) =>
            ir({ avaliador: a.chave, avaliador_nome: a.chave.startsWith("externo:") ? a.nome : undefined })
          }
        />
      )}
    </>
  );
}
