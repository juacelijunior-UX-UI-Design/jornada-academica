import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, FilePen, Loader2, Mail, Pencil, RefreshCw, Search, X } from "lucide-react";
import { toast } from "sonner";
import CartaoFaixa, { SeloFaixa } from "@/components/painel/CartaoFaixa";
import SeloStatus from "@/components/SeloStatus";
import { MudancasPedido } from "@/components/ingresso/CorrecaoTrabalho";
import { decidirCorrecao, editarParecer, listarCorrecoes, reenviarParecer } from "@/lib/fn-correcoes";

const SITUACAO = { pendente: "pendente", aprovada: "aprovado", recusada: "negado" };
const ROTULO = { pendente: "Em análise", aprovada: "Aprovada", recusada: "Recusada" };
const FILTROS = [
  { id: "pendente", rotulo: "Em análise" },
  { id: "aprovada", rotulo: "Aprovadas" },
  { id: "recusada", rotulo: "Recusadas" },
  { id: "todas", rotulo: "Todas" },
];
const MODALIDADE = { banner: "Banner", comunicacao_oral: "Comunicação oral" };
const dataBr = (d) =>
  d
    ? new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(d) ? d : `${d}Z`).toLocaleString("pt-BR", {
        timeZone: "America/Fortaleza",
        dateStyle: "short",
        timeStyle: "short",
      })
    : "";
const prazoBr = (d) => String(d || "").split("-").reverse().join("/");
const semAcento = (v) =>
  String(v || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

function Pedido({ pedido: s, onDecidido }) {
  const decidir = useServerFn(decidirCorrecao);
  const reenviar = useServerFn(reenviarParecer);
  const salvarParecer = useServerFn(editarParecer);
  const [editando, setEditando] = useState(false);
  const [parecer, setParecer] = useState(s.motivo_recusa || "");
  const [ocupado, setOcupado] = useState("");
  const [recusando, setRecusando] = useState(false);
  const [motivo, setMotivo] = useState("");
  // O cadastro mudou depois do pedido (ex.: a equipe corrigiu direto): avisa antes de aprovar.
  const mudouDepois =
    s.status === "pendente" &&
    s.atual &&
    (s.atual.titulo !== s.titulo_atual || s.atual.nome !== s.nome_atual || s.atual.coautores.join("|") !== s.coautores_atual.join("|"));

  async function enviar(aprovar) {
    if (ocupado) return;
    setOcupado(aprovar ? "aprovar" : "recusar");
    try {
      const res = await decidir({ data: { id: s.id, aprovar, motivo } });
      if (!res?.ok) {
        toast.error(res?.erro || "Não foi possível salvar a decisão.");
        return;
      }
      if (aprovar) toast.success("Correção aprovada. A inscrição foi atualizada.");
      else if (res.email_enviado) toast.success("Pedido recusado. O parecer foi enviado por e-mail.");
      else toast.warning(`Pedido recusado, mas o e-mail não foi enviado: ${res.email_erro || "erro no envio"}. Use "Reenviar parecer".`);
      setRecusando(false);
      onDecidido();
    } catch {
      toast.error("Não foi possível salvar a decisão. Tente novamente.");
    } finally {
      setOcupado("");
    }
  }

  async function mandarParecer() {
    if (ocupado) return;
    setOcupado("parecer");
    try {
      const res = await reenviar({ data: { id: s.id } });
      if (res?.ok) {
        toast.success("Parecer enviado por e-mail.");
        onDecidido();
      } else toast.error(res?.erro || "Não foi possível enviar o parecer.");
    } catch {
      toast.error("Não foi possível enviar o parecer. Tente novamente.");
    } finally {
      setOcupado("");
    }
  }

  async function gravarParecer(comEmail) {
    if (ocupado) return;
    setOcupado(comEmail ? "parecer-email" : "parecer-salvar");
    try {
      const res = await salvarParecer({ data: { id: s.id, motivo: parecer, reenviar: comEmail } });
      if (!res?.ok) {
        toast.error(res?.erro || "Não foi possível salvar o parecer.");
        return;
      }
      if (!comEmail) toast.success("Parecer atualizado.");
      else if (res.email_enviado) toast.success("Parecer atualizado e enviado por e-mail.");
      else toast.warning(`Parecer salvo, mas o e-mail não foi enviado: ${res.email_erro || "erro no envio"}.`);
      setEditando(false);
      onDecidido();
    } catch {
      toast.error("Não foi possível salvar o parecer. Tente novamente.");
    } finally {
      setOcupado("");
    }
  }

  return (
    <li className="jr-card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-linea bg-fundo/60 px-4 py-3">
        <div className="min-w-0 flex-1">
          <strong className="block leading-snug text-navy">{s.atual?.titulo || s.titulo_atual || "Trabalho sem título"}</strong>
          <span className="block text-[0.8rem] text-tinta-suave">
            {[s.atual?.nome || s.nome_atual, s.curso, s.disciplina, MODALIDADE[s.formato]].filter(Boolean).join(" · ")}
          </span>
          <span className="block text-[0.75rem] text-tinta-suave">
            Pedido de {s.email} em {dataBr(s.atualizado_em)}
          </span>
        </div>
        <SeloStatus situacao={SITUACAO[s.status]} texto={ROTULO[s.status]} />
      </div>
      <div className="space-y-3 p-4">
        <MudancasPedido pedido={s} />
        {s.justificativa && (
          <p className="m-0 rounded-lg border border-linea bg-white p-3 text-[0.88rem] text-tinta">
            <strong className="block text-[0.72rem] uppercase tracking-[0.08em] text-tinta-suave">Observação de quem pediu:</strong>
            {s.justificativa}
          </p>
        )}
        {!s.existe && <p className="jr-alerta jr-alerta-erro m-0">A inscrição deste trabalho foi excluída.</p>}
        {mudouDepois && (
          <p className="jr-alerta jr-alerta-info m-0 text-[0.85rem]">
            A inscrição mudou depois deste pedido. Ao aprovar, ela fica exatamente como na coluna "Depois".
          </p>
        )}
        {s.status === "recusada" &&
          (editando ? (
            <div className="space-y-2 rounded-lg border border-linea bg-white p-3">
              <label className="block">
                <span className="jr-label">Parecer da recusa</span>
                <textarea
                  className="jr-input min-h-[4.5rem]"
                  value={parecer}
                  onChange={(e) => setParecer(e.target.value)}
                  maxLength={500}
                  autoFocus
                />
              </label>
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setParecer(s.motivo_recusa || "");
                    setEditando(false);
                  }}
                  disabled={Boolean(ocupado)}
                  className="jr-botao jr-botao-contorno"
                >
                  Cancelar
                </button>
                <button type="button" onClick={() => gravarParecer(false)} disabled={Boolean(ocupado)} className="jr-botao jr-botao-contorno">
                  {ocupado === "parecer-salvar" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
                  Salvar
                </button>
                <button type="button" onClick={() => gravarParecer(true)} disabled={Boolean(ocupado)} className="jr-botao jr-botao-primario">
                  {ocupado === "parecer-email" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Mail className="h-4 w-4" aria-hidden="true" />}
                  Salvar e enviar e-mail
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="m-0 min-w-0 flex-1 text-[0.85rem] text-[#8a1820]">
                <strong>Parecer da recusa:</strong> {s.motivo_recusa || <em className="text-tinta-suave">sem parecer escrito</em>}
              </p>
              <button
                type="button"
                onClick={() => {
                  setParecer(s.motivo_recusa || "");
                  setEditando(true);
                }}
                disabled={Boolean(ocupado)}
                className="jr-botao jr-botao-contorno min-h-9 px-3 text-[0.82rem]"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Editar parecer
              </button>
            </div>
          ))}
        {s.status !== "pendente" && (
          <p className="m-0 text-[0.78rem] text-tinta-suave">
            Decidido por {s.decidido_por || "—"} em {dataBr(s.decidido_em)}
          </p>
        )}
        {s.status === "recusada" && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-linea bg-fundo/50 px-3 py-2">
            <span className={`flex items-center gap-1.5 text-[0.82rem] ${s.parecer_enviado_em ? "text-[#1d6b3a]" : "text-[#8a1820]"}`}>
              <Mail className="h-4 w-4 flex-none" aria-hidden="true" />
              {s.parecer_enviado_em
                ? `Parecer enviado por e-mail em ${dataBr(s.parecer_enviado_em)}`
                : `Parecer ainda não enviado por e-mail${s.parecer_erro ? ` (${s.parecer_erro})` : ""}`}
            </span>
            <button type="button" onClick={mandarParecer} disabled={Boolean(ocupado)} className="jr-botao jr-botao-contorno min-h-9 px-3 text-[0.82rem]">
              {ocupado === "parecer" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Mail className="h-4 w-4" aria-hidden="true" />}
              {s.parecer_enviado_em ? "Reenviar parecer" : "Enviar parecer"}
            </button>
          </div>
        )}

        {s.status === "pendente" && s.existe && (
          <>
            {recusando && (
              <label className="block">
                <span className="jr-label">
                  Parecer da recusa <span className="font-normal text-tinta-suave">(vai por e-mail para quem pediu)</span>
                </span>
                <textarea
                  className="jr-input min-h-[3.5rem]"
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  maxLength={500}
                  placeholder="Ex.: coautor não consta no trabalho enviado."
                />
              </label>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              {recusando ? (
                <>
                  <button type="button" onClick={() => setRecusando(false)} className="jr-botao jr-botao-contorno">
                    Voltar
                  </button>
                  <button type="button" onClick={() => enviar(false)} disabled={Boolean(ocupado)} className="jr-botao jr-botao-perigo">
                    {ocupado === "recusar" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <X className="h-4 w-4" aria-hidden="true" />}
                    Confirmar recusa
                  </button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => setRecusando(true)} disabled={Boolean(ocupado)} className="jr-botao jr-botao-contorno">
                    <X className="h-4 w-4" aria-hidden="true" />
                    Recusar
                  </button>
                  <button type="button" onClick={() => enviar(true)} disabled={Boolean(ocupado)} className="jr-botao jr-botao-primario">
                    {ocupado === "aprovar" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
                    Aprovar correção
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </li>
  );
}

export default function CorrecoesPainel() {
  const buscar = useServerFn(listarCorrecoes);
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["correcoes"],
    queryFn: () => buscar(),
    refetchInterval: 60000,
  });
  const [filtro, setFiltro] = useState("pendente");
  const [busca, setBusca] = useState("");

  const contagem = useMemo(() => {
    const c = { pendente: 0, aprovada: 0, recusada: 0, todas: 0 };
    for (const p of data?.pedidos || []) {
      c[p.status] = (c[p.status] || 0) + 1;
      c.todas += 1;
    }
    return c;
  }, [data]);

  const lista = useMemo(() => {
    const termo = semAcento(busca.trim());
    return (data?.pedidos || [])
      .filter((p) => filtro === "todas" || p.status === filtro)
      .filter(
        (p) =>
          !termo ||
          semAcento([p.titulo_atual, p.titulo_novo, p.nome_atual, p.nome_novo, p.email, ...p.coautores_novo].join(" ")).includes(termo),
      )
      // Em análise: o mais antigo primeiro (fila); nas outras abas, o mais recente primeiro.
      .sort((a, b) =>
        filtro === "pendente"
          ? String(a.atualizado_em).localeCompare(String(b.atualizado_em))
          : String(b.decidido_em || b.atualizado_em).localeCompare(String(a.decidido_em || a.atualizado_em)),
      );
  }, [data, filtro, busca]);

  if (isLoading) {
    return (
      <div className="grid min-h-[12rem] place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-royal" aria-label="Carregando pedidos" />
      </div>
    );
  }
  if (!data?.ok) return <div className="jr-alerta jr-alerta-erro">{data?.erro || "Não foi possível carregar os pedidos."}</div>;

  return (
    <CartaoFaixa
      Icone={FilePen}
      titulo="Pedidos de correção"
      descricao={data.aberto ? `Quem submeteu pode pedir até ${prazoBr(data.prazo)}, às 23:59 (na página Correção do trabalho, com e-mail e CPF).` : `Pedidos encerrados em ${prazoBr(data.prazo)}.`}
      extra={
        <>
          {contagem.pendente > 0 && <SeloFaixa>{contagem.pendente} em análise</SeloFaixa>}
          <button
            type="button"
            onClick={() => refetch()}
            className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20"
            aria-label="Atualizar pedidos"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
          </button>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Situação dos pedidos" className="flex flex-wrap gap-1.5">
          {FILTROS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filtro === f.id}
              onClick={() => setFiltro(f.id)}
              className={`rounded-full border px-3 py-1.5 text-[0.85rem] font-semibold transition-colors ${
                filtro === f.id ? "border-navy bg-navy text-white" : "border-linea bg-white text-tinta hover:border-royal"
              }`}
            >
              {f.rotulo} <span className="opacity-75">({contagem[f.id] || 0})</span>
            </button>
          ))}
        </div>
        <label className="relative ml-auto w-full sm:w-72">
          <span className="sr-only">Buscar pedido</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tinta-suave" aria-hidden="true" />
          <input
            className="jr-input !min-h-10 pl-9"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por título, nome ou e-mail"
          />
        </label>
      </div>

      {lista.length === 0 ? (
        <p className="m-0 rounded-lg border border-dashed border-linea p-6 text-center text-tinta-suave">
          {filtro === "pendente" ? "Nenhum pedido aguardando análise." : "Nenhum pedido aqui."}
        </p>
      ) : (
        <ul className="m-0 list-none space-y-4 p-0">
          {lista.map((p) => (
            <Pedido key={p.id} pedido={p} onDecidido={() => refetch()} />
          ))}
        </ul>
      )}
    </CartaoFaixa>
  );
}
