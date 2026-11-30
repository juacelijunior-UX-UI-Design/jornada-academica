import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Crown, Globe, Loader2, ScanLine, Search, Send, ShieldCheck, Ticket, UserRound } from "lucide-react";
import { listarUsuarios } from "@/lib/fn-equipe";
import { listarSolicitacoesCheckin } from "@/lib/fn-checkin";
import { PERFIS } from "@/lib/perfis";
import EquipeForm from "@/components/painel/EquipeForm";
import EquipeLista, { ESTILO_PERFIL } from "@/components/painel/EquipeLista";
import SolicitacoesCheckin from "@/components/painel/SolicitacoesCheckin";
import RemoverConta from "@/components/painel/RemoverConta";

const ABAS = [
  { id: "pedidos", titulo: "Monitores", Icone: ScanLine },
  { id: "equipe", titulo: "Equipe", Icone: ShieldCheck },
  { id: "contas", titulo: "Contas do site", Icone: UserRound },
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
  suporte: "bg-[#e9effc] text-[#0040ce]",
  professor: "bg-[#e8f6ee] text-[#166b3b]",
  monitor: "bg-[#fff6d9] text-[#7a5800]",
};

// Tipo de inscrição de quem não tem perfil de equipe.
const ESTILO_INSCRICAO = {
  aluno: { Icone: Send, texto: "Submissão · Aluno", classe: "border-[#c7cdfa] bg-[#eef0ff] text-[#3b2fb0]" },
  externo: { Icone: Globe, texto: "Submissão · Público externo", classe: "border-[#a9dede] bg-[#e7f7f7] text-[#0f6464]" },
  participante: { Icone: Ticket, texto: "Participante", classe: "border-[#f5c2dc] bg-[#fdf0f7] text-[#9d174d]" },
  monitor: { Icone: ScanLine, texto: "Pedido de monitor", classe: "border-dashed border-[#f3d27a] bg-[#fffaf0] text-[#7a5800]" },
};
const ORDEM_INSCRICAO = ["aluno", "externo", "participante", "monitor"];

function SelosInscricao({ inscricoes }) {
  const lista = [...(inscricoes || [])].sort((a, b) => ORDEM_INSCRICAO.indexOf(a.tipo) - ORDEM_INSCRICAO.indexOf(b.tipo));
  if (!lista.length) {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-full border border-dashed border-[#c5cde0] px-2.5 py-1 text-[0.8rem] font-semibold text-tinta-suave">
        Sem inscrição no evento
      </span>
    );
  }
  return lista.map((i) => {
    const e = ESTILO_INSCRICAO[i.tipo];
    if (!e) return null;
    const extra = i.tipo === "monitor" ? (i.status === "recusada" ? " · recusado" : " · aguardando") : "";
    return (
      <span key={i.tipo} className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[0.8rem] font-semibold ${e.classe}`}>
        <e.Icone className="h-3.5 w-3.5" aria-hidden="true" />
        {e.texto}
        {extra}
      </span>
    );
  });
}

function SeloPerfil({ perfil, inscricoes }) {
  const e = ESTILO_PERFIL[perfil];
  if (!e) return <SelosInscricao inscricoes={inscricoes} />;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[0.8rem] font-semibold ${e.classe} ${e.cor}`}>
      <e.Icone className="h-3.5 w-3.5" aria-hidden="true" />
      {PERFIS[perfil]}
    </span>
  );
}

const FILTROS = [
  { id: "todas", titulo: "Todas" },
  { id: "com", titulo: "Com perfil" },
  { id: "sem", titulo: "Sem perfil" },
  { id: "nenhuma", titulo: "Sem inscrição" },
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
  });
  // Mesma chave usada em SolicitacoesCheckin: a contagem da aba acompanha as aprovações.
  const { data: pedidos } = useQuery({ queryKey: ["solicitacoes-checkin"], queryFn: () => carregarPedidos() });
  const pendentes = (pedidos?.solicitacoes || []).filter((s) => s.status === "pendente").length;

  const [aba, setAba] = useState(null);
  const abaAtual = aba ?? (pendentes > 0 ? "pedidos" : "equipe");
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState("todas");

  const perfis = useMemo(() => new Map((data?.membros || []).map((m) => [String(m.email).toLowerCase(), m.perfil])), [data]);
  const perfilDe = (email) => perfis.get(String(email || "").toLowerCase());

  const contagemFiltro = useMemo(() => {
    const todas = data?.contas || [];
    const com = todas.filter((c) => perfis.has(String(c.email || "").toLowerCase())).length;
    const nenhuma = todas.filter((c) => !perfis.has(String(c.email || "").toLowerCase()) && !c.inscricoes?.length).length;
    return { todas: todas.length, com, sem: todas.length - com, nenhuma };
  }, [data, perfis]);

  const contas = useMemo(() => {
    const termo = semAcento(busca.trim());
    let lista = data?.contas || [];
    const temPerfil = (c) => perfis.has(String(c.email || "").toLowerCase());
    if (filtro === "com") lista = lista.filter(temPerfil);
    else if (filtro === "sem") lista = lista.filter((c) => !temPerfil(c));
    else if (filtro === "nenhuma") lista = lista.filter((c) => !temPerfil(c) && !c.inscricoes?.length);
    return termo ? lista.filter((c) => semAcento(`${c.nome} ${c.email}`).includes(termo)) : lista;
  }, [data, busca, filtro, perfis]);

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

  const contagem = { pedidos: pendentes, equipe: data.membros.length, contas: data.contas.length };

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
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="mb-1 font-heading text-[1.1rem] font-extrabold text-navy">Contas cadastradas</h2>
              <p className="jr-legenda">
                {data.contas.length} conta(s) no site. Para dar acesso ao painel, use a aba Equipe.
              </p>
              <p className="jr-legenda mt-1">
                Administradores do aplicativo podem remover contas pelos botões abaixo. Isso mantém inscrições,
                presenças e certificados. Para liberar uma nova inscrição, use a aba Inscrições.
              </p>
            </div>
            <label className="relative w-full sm:w-72">
              <span className="sr-only">Buscar conta</span>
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

          <div role="group" aria-label="Filtrar contas" className="mt-4 flex flex-wrap gap-2">
            {FILTROS.map((f) => {
              const ativo = filtro === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={ativo}
                  onClick={() => setFiltro(f.id)}
                  className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 text-[0.88rem] font-semibold transition ${
                    ativo ? "border-navy bg-navy text-white" : "border-linea bg-white text-navy hover:bg-fundo"
                  }`}
                >
                  {f.titulo}
                  <span className={`rounded-full px-1.5 text-[0.75rem] ${ativo ? "bg-white/20" : "bg-fundo text-tinta-suave"}`}>
                    {contagemFiltro[f.id]}
                  </span>
                </button>
              );
            })}
          </div>

          {contas.length === 0 ? (
            <p className="mt-4 text-tinta-suave">Nenhuma conta encontrada.</p>
          ) : (
            <ul className="mt-3 divide-y divide-linea overflow-hidden rounded-xl border border-linea text-[0.95rem]">
              {contas.map((c) => {
                const perfil = perfilDe(c.email);
                const propria = c.id === data.usuario_atual_id;
                return (
                  <li
                    key={c.id}
                    className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 p-3 transition hover:bg-fundo/40 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto] ${
                      propria ? "bg-[#fffbea]" : ""
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`grid h-10 w-10 place-items-center rounded-full font-heading text-[0.85rem] font-extrabold ${
                        AVATAR[perfil] || "bg-[#eef1f8] text-tinta-suave"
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
                      <span className="block break-all text-[0.85rem] text-tinta-suave">{c.email}</span>
                    </span>
                    <span className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:justify-end">
                      {c.role === "admin" && (
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#d9c8ff] bg-[#f3edff] px-2.5 py-1 text-[0.8rem] font-semibold text-[#5b2fbf]">
                          <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                          Administrador do app
                        </span>
                      )}
                      <SeloPerfil perfil={perfil} inscricoes={c.inscricoes} />
                    </span>
                    {data.pode_remover_contas && (
                      <span className="col-span-2 flex justify-end sm:col-span-1">
                        {propria ? (
                          <span className="inline-flex min-h-9 items-center px-3 text-[0.85rem] font-semibold text-tinta-suave">Sua conta</span>
                        ) : (
                          <RemoverConta conta={c} propria={false} />
                        )}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}