import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileSpreadsheet, ListChecks, Trophy, Users } from "lucide-react";
import PainelCabecalho from "@/components/painel/PainelCabecalho";
import FichasPainel from "@/components/painel/FichasPainel";
import AvaliacaoPorProfessor from "@/components/painel/AvaliacaoPorProfessor";
import RankingFichas from "@/components/painel/RankingFichas";
import { meuAcesso } from "@/lib/fn-equipe";
import { PERFIS_GESTAO } from "@/lib/perfis";

const texto = (v, max) => (typeof v === "string" && v ? v.slice(0, max) : undefined);
const ABAS = ["fichas", "professores", "ranking"];

const DESCRICAO = {
  fichas: "Nota de 0 a 10 por critério, total somado e salvo automaticamente.",
  professores: "Progresso das fichas de cada avaliador e acesso direto às fichas de cada um.",
  ranking: "Classificação pela média das fichas, para indicar quem pode ser premiado.",
};

export const Route = createFileRoute("/_authed/painel/fichas")({
  head: () => ({ meta: [{ title: "Fichas de avaliação | Painel da Jornada" }] }),
  validateSearch: (search) => ({
    aba: ABAS.includes(search.aba) ? search.aba : undefined,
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
  const aba = !gestao ? "fichas" : busca.aba || "fichas";
  const ir = (mudancas) => navigate({ search: (s) => ({ ...s, ...mudancas }) });

  const abas = [
    { id: "fichas", rotulo: "Avaliação", Icone: ListChecks },
    { id: "professores", rotulo: "Avaliação por Professor", curto: "Por Professor", Icone: Users },
    { id: "ranking", rotulo: "Ranking", Icone: Trophy },
  ];

  return (
    <>
      <PainelCabecalho Icone={FileSpreadsheet} titulo="Fichas de avaliação" descricao={DESCRICAO[aba]}>
        {gestao && (
          <div
            className="inline-flex max-w-full rounded-xl border border-linea bg-white p-1 shadow-sm print:hidden"
            role="tablist"
            aria-label="Avaliação, avaliação por professor ou ranking"
          >
            {abas.map(({ id, rotulo, curto, Icone }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={aba === id}
                onClick={() => ir({ aba: id === "fichas" ? undefined : id })}
                className={`inline-flex min-h-10 min-w-0 items-center gap-2 rounded-lg px-3 text-[0.9rem] font-bold transition-colors sm:px-4 sm:text-[0.92rem] ${
                  aba === id ? "bg-navy text-white" : "text-tinta-suave hover:text-navy"
                }`}
              >
                <Icone className="h-4 w-4 flex-none" aria-hidden="true" />
                <span className="truncate">
                  <span className={curto ? "sm:hidden" : ""}>{curto || rotulo}</span>
                  {curto && <span className="hidden sm:inline">{rotulo}</span>}
                </span>
              </button>
            ))}
          </div>
        )}
      </PainelCabecalho>

      {aba === "ranking" && <RankingFichas />}

      {aba === "professores" && (
        <AvaliacaoPorProfessor
          onAbrir={(a) =>
            ir({
              aba: undefined,
              trabalho: undefined,
              avaliador: a.chave,
              avaliador_nome: a.chave.startsWith("externo:") ? a.nome : undefined,
            })
          }
        />
      )}

      {aba === "fichas" && (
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