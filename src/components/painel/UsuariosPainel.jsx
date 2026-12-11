import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { base44 } from "@/api/base44Client";
import { Crown, Globe, GraduationCap, Info, Loader2, ScanLine, Search, Send, ShieldCheck, Ticket, UserPlus, UserRound, UserX, Users } from "lucide-react";
import { listarUsuarios } from "@/lib/fn-equipe";
import { listarSolicitacoesCheckin } from "@/lib/fn-checkin";
import { PERFIS } from "@/lib/perfis";
import EquipeForm from "@/components/painel/EquipeForm";
import EquipeLista, { ESTILO_PERFIL } from "@/components/painel/EquipeLista";
import SolicitacoesCheckin from "@/components/painel/SolicitacoesCheckin";
import RemoverConta from "@/components/painel/RemoverConta";
import RemoverSemInscricao from "@/components/painel/RemoverSemInscricao";

const ABAS = [
  { id: "pedidos", titulo: "Monitores", Icone: UserPlus },
  { id: "equipe", titulo: "Equipe", Icone: ShieldCheck },
  { id: "contas", titulo: "Pessoas", Icone: UserRound },
];

const iniciais = (nome, email) =>
  String(nome || email || "?")
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("") || "?";

// Cor do avatar: a do perfil de equipe (ou neutra, para quem não tem perfil).
const AVATAR = {
  administrador: "bg-navy text-amarelo",
  suporte: "bg-[#0040ce] text-white",
  professor: "bg-[#166b3b] text-white",
  monitor: "bg-[#7a5800] text-white",
};

// Tipo de inscrição de quem não tem perfil de equipe.
const ESTILO_INSCRICAO = {
  aluno: {
    Icone: Send,
    texto: "Submissão · Aluno",
    classe: "border-[#c7cdfa] bg-[#eef0ff] text-[#3b2fb0]",
    icone: "bg-[#3b2fb0] text-white",
  },
  externo: {
    Icone: Globe,
    texto: "Público externo",
    classe: "border-[#a9dede] bg-[#e7f7f7] text-[#0f6464]",
    icone: "bg-[#0f6464] text-white",
  },
  participante: {
    Icone: Ticket,
    texto: "Participante",
    classe: "border-[#f5c2dc] bg-[#fdf0f7] text-[#9d174d]",
    icone: "bg-[#9d174d] text-white",
  },
  monitor: {
    Icone: UserPlus,
    texto: "Pedido de monitor",
    classe: "border-dashed border-[#f3d27a] bg-[#fffaf0] text-[#7a5800]",
    icone: "bg-[#b45309] text-white",
  },
};
const ORDEM_INSCRICAO = ["aluno", "externo", "participante", "monitor"];

function SelosInscricao({ inscricoes }) {
  const lista = [...(inscricoes || [])].sort((a, b) => ORDEM_INSCRICAO.indexOf(a.tipo) - ORDEM_INSCRICAO.indexOf(b.tipo));
  if (!lista.length) return null;
  return lista.map((i) => {
    const e = ESTILO_INSCRICAO[i.tipo];
    if (!e) return null;
    const extra = i.tipo === "monitor" ? (i.status === "recusada" ? " · recusado" : " · aguardando") : "";
    return (
      <span key={i.tipo} className={`jr-selo whitespace-normal ${e.classe}`}>
        <span className={`grid h-5 w-5 flex-none place-items-center rounded-full ${e.icone}`} aria-hidden="true">
          <e.Icone className="h-3 w-3" />
        </span>
        {e.texto}
        {extra}
      </span>
    );
  });
}

// Mostra o perfil de equipe (se houver) e as inscrições da pessoa, juntos.
function SeloPerfil({ perfil, inscricoes }) {
  const e = ESTILO_PERFIL[perfil];
  if (!e && !(inscricoes || []).length) {
    return (
      <span className="jr-selo whitespace-normal border-dashed border-[#c5cde0] text-tinta-suave">
        <span className="grid h-5 w-5 flex-none place-items-center rounded-full bg-[#5b6480] text-white" aria-hidden="true">
          <UserX className="h-3 w-3" />
        </span>
        Sem inscrição no evento
      </span>
    );
  }
  return (
    <>
      {e && (
        <span className={`jr-selo whitespace-normal ${e.classe} ${e.cor}`}>
          <span className={`grid h-5 w-5 flex-none place-items-center rounded-full ${e.icone}`} aria-hidden="true">
            <e.Icone className="h-3 w-3" />
          </span>
          {PERFIS[perfil]}
        </span>
      )}
      <SelosInscricao inscricoes={inscricoes} />
    </>
  );
}

// Cartões de resumo (também funcionam como filtro). Quem tem perfil conta em "Equipe";
// os demais, pelo tipo de inscrição feita no site (uma pessoa pode ter mais de um tipo).
const CATEGORIAS = [
  { id: "todas", titulo: "Todas as pessoas", Icone: Users, cor: "bg-navy text-amarelo" },
  { id: "equipe", titulo: "Equipe do evento", Icone: ShieldCheck, cor: "bg-[#0040ce] text-white" },
  { id: "aluno", titulo: "Submissão · Aluno", Icone: Send, cor: "bg-[#3b2fb0] text-white" },
  { id: "externo", titulo: "Público externo", Icone: Globe, cor: "bg-[#0f6464] text-white" },
  { id: "participante", titulo: "Participante", Icone: Ticket, cor: "bg-[#9d174d] text-white" },
  { id: "professor_equipe", titulo: "Professores", Icone: GraduationCap, cor: "bg-[#166b3b] text-white" },
  { id: "monitor_equipe", titulo: "Monitores", Icone: ScanLine, cor: "bg-[#7a5800] text-white" },
  { id: "monitor", titulo: "Pedido de monitor", Icone: UserPlus, cor: "bg-[#b45309] text-white" },
  { id: "nenhuma", titulo: "Sem inscrição", Icone: UserX, cor: "bg-[#5b6480] text-white" },
];

const semAcento = (t) =>
  String(t || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export default function UsuariosPainel() {
  const carregar = useServerFn(listarUsuarios);
  const carregarPedidos = useServerFn(listarSolicitacoesCheckin);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["usuarios-painel"],
    queryFn: () => carregar(),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  // Mesma chave usada em SolicitacoesCheckin: a contagem da aba acompanha as aprovações.
  const { data: pedidos } = useQuery({ queryKey: ["solicitacoes-checkin"], queryFn: () => carregarPedidos() });
  const pendentes = (pedidos?.solicitacoes || []).filter((s) => s.status === "pendente").length;

  // Números em tempo real: nova inscrição, mudança na equipe ou pedido de monitor recarregam a lista.
  const queryClient = useQueryClient();
  useEffect(() => {
    const atualizar = () => queryClient.invalidateQueries({ queryKey: ["usuarios-painel"] });
    const cancelar = [
      base44.entities.Participante.subscribe(atualizar),
      base44.entities.Equipe.subscribe(atualizar),
      base44.entities.SolicitacaoCheckin.subscribe(() => {
        queryClient.invalidateQueries({ queryKey: ["solicitacoes-checkin"] });
        atualizar();
      }),
    ];
    return () => cancelar.forEach((cancelarUm) => cancelarUm?.());
  }, [queryClient]);

  const [aba, setAba] = useState(null);
  const abaAtual = aba ?? (pendentes > 0 ? "pedidos" : "equipe");
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState("todas");

  // Categoria(s) de cada pessoa: equipe e inscrições contam juntas (ninguém fica de fora).
  const categoriasDe = useMemo(() => {
    return (c) => {
      const cats = [];
      if (c.perfil) cats.push("equipe");
      if (c.perfil === "professor" || c.perfil === "avaliador") cats.push("professor_equipe");
      if (c.perfil === "monitor") cats.push("monitor_equipe");
      for (const i of c.inscricoes || []) if (!cats.includes(i.tipo)) cats.push(i.tipo);
      return cats.length ? cats : ["nenhuma"];
    };
  }, []);

  const contagemFiltro = useMemo(() => {
    const todas = data?.pessoas || [];
    const n = Object.fromEntries(CATEGORIAS.map((k) => [k.id, 0]));
    n.todas = todas.length;
    for (const c of todas) for (const k of categoriasDe(c)) n[k] = (n[k] || 0) + 1;
    return n;
  }, [data, categoriasDe]);

  const pessoas = useMemo(() => {
    const termo = semAcento(busca.trim());
    let lista = data?.pessoas || [];
    if (filtro !== "todas") lista = lista.filter((c) => categoriasDe(c).includes(filtro));
    if (termo) lista = lista.filter((c) => semAcento(`${c.nome} ${c.nome_conta || ""} ${c.email}`).includes(termo));
    // Ordem alfabética pelo nome (quem está sem nome no fim, pelo e-mail).
    return [...lista].sort((a, b) => {
      if (!a.nome !== !b.nome) return a.nome ? -1 : 1;
      return String(a.nome || a.email).localeCompare(String(b.nome || b.email), "pt-BR", { sensitivity: "base" });
    });
  }, [data, busca, filtro, categoriasDe]);

  if (isLoading) {
    return (
      <p className="jr-card flex items-center gap-3 p-6 text-tinta-suave">
        <Loader2 className="h-5 w-5 animate-spin text-royal" aria-hidden="true" />
        Carregando usuários…
      </p>
    );
  }
  if (isError || !data?.ok) {
    return <div className="jr-alerta jr-alerta-erro" role="alert">{data?.erro || "Não foi possível carregar os usuários."}</div>;
  }

  const contagem = { pedidos: pendentes, equipe: data.membros.length, contas: data.pessoas.length };

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Seções de usuários" className="grid grid-cols-3 gap-1.5 rounded-xl border border-linea bg-white p-1.5">
        {ABAS.map(({ id, titulo, Icone }) => {
          const ativa = abaAtual === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={ativa}
              onClick={() => setAba(id)}
              className={`flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-[0.85rem] font-semibold leading-tight transition sm:flex-row sm:gap-2 sm:text-[0.92rem] ${
                ativa ? "bg-navy text-white" : "text-navy hover:bg-fundo"
              }`}
            >
              <Icone className="h-4 w-4 flex-none" aria-hidden="true" />
              <span className="text-center">{titulo}</span>
              <span
                className={`rounded-full px-2 text-[0.75rem] ${
                  id === "pedidos" && pendentes > 0
                    ? "bg-amarelo text-navy"
                    : ativa
                      ? "bg-white/20 text-white"
                      : "bg-fundo text-tinta-suave"
                }`}
              >
                {contagem[id]}
              </span>
            </button>
          );
        })}
      </div>

      {abaAtual === "pedidos" && <SolicitacoesCheckin onAtualizar={refetch} />}

      {abaAtual === "equipe" && (
        <>
          <EquipeForm onSalvo={refetch} />
          <section className="jr-card p-5">
            <h2 className="mb-1 font-heading text-[1.1rem] font-extrabold text-navy">Equipe com acesso ao painel</h2>
            <p className="jr-legenda mb-4">Mude o perfil na lista para alterar o que a pessoa pode fazer.</p>
            <EquipeLista membros={data.membros} onAtualizar={refetch} />
          </section>
        </>
      )}

      {abaAtual === "contas" && (
        <section className="jr-card p-5">
          <div className="flex flex-wrap items-center gap-3 border-b border-linea pb-4">
            <span className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-navy text-amarelo">
              <UserRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-heading text-[1.15rem] font-extrabold text-navy">Pessoas do evento</h2>
              <p className="jr-legenda">Quem se inscreveu, quem é da equipe e quem criou conta. Para dar acesso ao painel, use a aba Equipe.</p>
            </div>
          </div>

          {data.totais && (
            <p className="mt-3 rounded-lg bg-fundo px-3.5 py-2.5 text-[0.85rem] leading-snug text-tinta-suave">
              <strong className="text-navy">{data.totais.contas} contas</strong> para{" "}
              <strong className="text-navy">{data.totais.inscricoes} inscrições</strong> no evento.
            </p>
          )}

          <div role="group" aria-label="Resumo e filtro das pessoas" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {CATEGORIAS.map(({ id, titulo, Icone, cor }) => {
              const ativo = filtro === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={ativo}
                  onClick={() => setFiltro(id)}
                  className={`flex min-w-0 flex-col items-start gap-2 rounded-xl border-2 p-3 text-left transition ${
                    ativo ? "border-navy bg-[#f4f7fe] shadow-[0_6px_16px_rgba(1,28,99,0.14)]" : "border-linea bg-white hover:border-[#b7c8f0] hover:bg-fundo/40"
                  }`}
                >
                  <span className={`grid h-8 w-8 place-items-center rounded-xl ${cor}`}>
                    <Icone className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="font-heading text-[1.5rem] font-extrabold leading-none text-navy">
                    {contagemFiltro[id] || 0}
                  </span>
                  <span className="text-[0.8rem] font-semibold leading-tight text-tinta-suave">{titulo}</span>
                </button>
              );
            })}
          </div>

          {filtro === "nenhuma" && (
            <RemoverSemInscricao
              podeRemover={Boolean(data.pode_remover_contas)}
              total={(data.pessoas || []).filter((c) => c.conta_id && c.role !== "admin" && c.conta_id !== data.usuario_atual_id && categoriasDe(c).includes("nenhuma")).length}
            />
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-[0.9rem] text-tinta-suave">
              Mostrando <strong className="text-navy">{pessoas.length}</strong> de {data.pessoas.length} pessoas
              {filtro !== "todas" && (
                <>
                  {" "}·{" "}
                  <button type="button" onClick={() => setFiltro("todas")} className="font-semibold text-royal hover:underline">
                    ver todas
                  </button>
                </>
              )}
            </p>
            <label className="relative w-full sm:w-80">
              <span className="sr-only">Buscar pessoa</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tinta-suave" aria-hidden="true" />
              <input
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar por nome ou e-mail"
                className="jr-input !min-h-11 pl-9"
              />
            </label>
          </div>

          {pessoas.length === 0 ? (
            <p className="mt-4 text-tinta-suave">Ninguém encontrado.</p>
          ) : (
            <ul className="mt-3 divide-y divide-linea overflow-hidden rounded-xl border border-linea text-[0.95rem]">
              {pessoas.map((c) => {
                const perfil = c.perfil;
                const propria = Boolean(c.conta_id) && c.conta_id === data.usuario_atual_id;
                return (
                  <li
                    key={c.email}
                    className={`flex min-w-0 flex-col gap-2.5 p-3 transition hover:bg-fundo/40 sm:grid sm:grid-cols-[auto_minmax(0,1fr)_auto_auto] sm:items-center sm:gap-3 ${
                      propria ? "bg-[#fffbea]" : ""
                    }`}
                  >
                    {/* No celular: identidade em cima, selos no meio e a ação na largura toda. */}
                    <div className="flex min-w-0 items-center gap-3 sm:contents">
                      <span
                        aria-hidden="true"
                        className={`grid h-10 w-10 flex-none place-items-center rounded-full font-heading text-[0.85rem] font-extrabold ${
                          AVATAR[perfil] || "bg-[#5b6480] text-white"
                        }`}
                      >
                        {iniciais(c.nome, c.email)}
                      </span>
                      <span className="min-w-0">
                        <strong className="flex flex-wrap items-center gap-2 break-words text-navy">
                          {c.nome || "Sem nome"}
                          {propria && (
                            <span className="rounded-full bg-amarelo px-2 py-0.5 text-[0.72rem] font-bold text-navy">Você</span>
                          )}
                        </strong>
                        <span className="block truncate text-[0.85rem] text-tinta-suave" title={c.email}>
                          {c.email}
                        </span>
                        {c.nome_conta && (
                          <span className="mt-0.5 block text-[0.76rem] text-[#8a5a00]" title="Nome digitado ao criar a conta no site">
                            Nome na conta do site: {c.nome_conta}
                          </span>
                        )}
                      </span>
                    </div>
                    {/* Selos e Remover do mesmo tamanho: duas colunas iguais no celular, lado a lado no computador. */}
                    <span className="grid grid-cols-2 gap-2 sm:flex sm:min-w-0 sm:flex-wrap sm:items-center sm:justify-end">
                      {c.role === "admin" && (
                        <span className="jr-selo whitespace-normal border-[#d9c8ff] bg-[#f3edff] text-[#5b2fbf]">
                          <span className="grid h-5 w-5 flex-none place-items-center rounded-full bg-[#5b2fbf] text-white" aria-hidden="true">
                            <Crown className="h-3 w-3" />
                          </span>
                          Administrador do app
                        </span>
                      )}
                      <SeloPerfil perfil={perfil} inscricoes={c.inscricoes} />
                      {data.pode_remover_contas &&
                        c.conta_id &&
                        (propria ? (
                          <span className="jr-selo whitespace-normal border-dashed border-[#c5cde0] text-tinta-suave">
                            Sua conta
                          </span>
                        ) : (
                          <span className="flex min-w-0">
                            <RemoverConta conta={{ id: c.conta_id, nome: c.nome, email: c.email }} propria={false} />
                          </span>
                        ))}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {data.pode_remover_contas && (
            <p className="mt-4 flex items-start gap-2 rounded-lg bg-fundo px-3.5 py-2.5 text-[0.85rem] text-tinta-suave">
              <Info className="mt-0.5 h-4 w-4 flex-none text-royal" aria-hidden="true" />
              <span>
                <strong className="text-navy">Remover</strong> apaga só o login: inscrições, presenças e certificados são mantidos.
              </span>
            </p>
          )}
        </section>
      )}
    </div>
  );
}