import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { FilePen, Loader2, LogOut, Search, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import SeloStatus from "@/components/SeloStatus";
import { cancelarCorrecao, consultarCorrecao, solicitarCorrecao } from "@/lib/fn-correcoes";
import { cpfValido, mascaraCpf } from "@/lib/validacao";

const SITUACAO = { pendente: "pendente", aprovada: "aprovado", recusada: "negado" };
const ROTULO = { pendente: "Em análise", aprovada: "Aprovada", recusada: "Recusada" };
const dataBr = (d) =>
  d
    ? new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(d) ? d : `${d}Z`).toLocaleString("pt-BR", {
        timeZone: "America/Fortaleza",
        dateStyle: "short",
        timeStyle: "short",
      })
    : "";
const prazoBr = (d) => String(d || "").split("-").reverse().join("/");
const juntar = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}` : l[0] || "Nenhum");

// O que muda no pedido, campo a campo (só os campos alterados).
export function MudancasPedido({ pedido: s }) {
  const itens = [];
  if (s.titulo_novo !== s.titulo_atual) itens.push(["Título", s.titulo_atual, s.titulo_novo]);
  if (s.nome_novo !== s.nome_atual) itens.push(["Apresentador", s.nome_atual, s.nome_novo]);
  const ca = s.coautores_atual.join("|");
  if (s.coautores_novo.join("|") !== ca) itens.push(["Coautores", juntar(s.coautores_atual), juntar(s.coautores_novo)]);
  return (
    <dl className="m-0 space-y-2">
      {itens.map(([rotulo, antes, depois]) => (
        <div key={rotulo} className="rounded-lg border border-linea bg-white p-3 text-[0.88rem]">
          <dt className="mb-1 text-[0.72rem] font-bold uppercase tracking-[0.08em] text-tinta-suave">{rotulo}:</dt>
          <dd className="m-0 grid gap-1.5 sm:grid-cols-2">
            <span className="rounded-md bg-[#fdecee] px-2 py-1 text-[#8a1820]">
              <span className="block text-[0.68rem] font-bold uppercase tracking-[0.08em]">Antes</span>
              <span className="break-words">{antes || "—"}</span>
            </span>
            <span className="rounded-md bg-[#e8f6ee] px-2 py-1 text-[#145c33]">
              <span className="block text-[0.68rem] font-bold uppercase tracking-[0.08em]">Depois</span>
              <span className="break-words font-semibold">{depois || "—"}</span>
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function FormularioCorrecao({ dados, credenciais, pendente, onFechar, onEnviado }) {
  const enviar = useServerFn(solicitarCorrecao);
  const base = pendente
    ? { nome: pendente.nome_novo, titulo: pendente.titulo_novo, coautores: pendente.coautores_novo, justificativa: pendente.justificativa }
    : { ...dados.atual, justificativa: "" };
  const [form, setForm] = useState({
    nome: base.nome,
    titulo: base.titulo,
    coautores: base.coautores.join("\n"),
    justificativa: base.justificativa || "",
  });
  const [erros, setErros] = useState({});
  const [enviando, setEnviando] = useState(false);
  const muda = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const qtd = form.coautores.split("\n").map((n) => n.trim()).filter(Boolean).length;

  async function onSubmit(e) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErros({});
    try {
      const res = await enviar({
        data: { ...form, coautores: form.coautores.split("\n"), ...credenciais },
      });
      if (!res?.ok) {
        if (res?.erros) setErros(res.erros);
        toast.error(res?.erro || "Confira os campos destacados.");
        return;
      }
      toast.success(res.substituido ? "Pedido atualizado. A equipe vai analisar." : "Pedido enviado. A equipe vai analisar.");
      onEnviado();
    } catch {
      toast.error("Não foi possível enviar o pedido. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-navy">Solicitar correção do trabalho</DialogTitle>
          <DialogDescription>
            Corrija o que vai sair no certificado. A equipe confere o pedido antes de alterar a inscrição. Prazo: até{" "}
            {prazoBr(dados.prazo)}, às 23:59.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <label className="block">
            <span className="jr-label">Título do trabalho</span>
            <textarea
              className="jr-input min-h-[4.5rem]"
              value={form.titulo}
              onChange={muda("titulo")}
              maxLength={200}
              aria-invalid={Boolean(erros.titulo)}
            />
            <span className="mt-1 block text-right text-[0.75rem] text-tinta-suave">{form.titulo.length}/200</span>
            {erros.titulo && <span className="jr-erro">{erros.titulo}</span>}
          </label>
          <label className="block">
            <span className="jr-label">Nome do apresentador</span>
            <input className="jr-input" value={form.nome} onChange={muda("nome")} maxLength={150} aria-invalid={Boolean(erros.nome)} />
            {erros.nome && <span className="jr-erro">{erros.nome}</span>}
          </label>
          <label className="block">
            <span className="jr-label">
              Coautores <span className="font-normal text-tinta-suave">(um nome completo por linha, até {dados.max_coautores})</span>
            </span>
            <textarea
              className="jr-input min-h-[9rem]"
              value={form.coautores}
              onChange={muda("coautores")}
              placeholder={"Maria da Silva Santos\nJoão Pedro Oliveira"}
              aria-invalid={Boolean(erros.coautores)}
            />
            <span className={`mt-1 block text-right text-[0.75rem] ${qtd > dados.max_coautores ? "font-bold text-[#c81d28]" : "text-tinta-suave"}`}>
              {qtd} de {dados.max_coautores}
            </span>
            {erros.coautores && <span className="jr-erro">{erros.coautores}</span>}
          </label>
          <label className="block">
            <span className="jr-label">
              Observação para a equipe <span className="font-normal text-tinta-suave">(opcional)</span>
            </span>
            <textarea
              className="jr-input min-h-[4rem]"
              value={form.justificativa}
              onChange={muda("justificativa")}
              maxLength={500}
              placeholder="Ex.: o nome da coautora estava com erro de digitação."
            />
          </label>
          <p className="m-0 rounded-lg bg-fundo px-3 py-2 text-[0.8rem] text-tinta-suave">
            Modalidade, disciplina, curso e arquivo não podem ser alterados. Coautores devem ser pessoas que participaram do trabalho.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={onFechar} className="jr-botao jr-botao-contorno">
              Cancelar
            </button>
            <button type="submit" disabled={enviando} className="jr-botao jr-botao-primario">
              {enviando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
              {pendente ? "Atualizar pedido" : "Enviar pedido"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Identificação por e-mail e CPF (sem login) e, depois, o pedido de correção.
export default function CorrecaoTrabalho() {
  const consultar = useServerFn(consultarCorrecao);
  const cancelar = useServerFn(cancelarCorrecao);
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [erros, setErros] = useState({});
  const [buscando, setBuscando] = useState(false);
  const [credenciais, setCredenciais] = useState(null);
  const [data, setData] = useState(null);
  const [aberto, setAberto] = useState(false);
  const [cancelando, setCancelando] = useState(false);

  async function carregar(cred) {
    const res = await consultar({ data: cred });
    if (!res?.encontrado) return res;
    setCredenciais(cred);
    setData(res);
    return res;
  }

  async function onEntrar(e) {
    e.preventDefault();
    if (buscando) return;
    const novos = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) novos.email = "Informe o e-mail da inscrição.";
    if (!cpfValido(cpf)) novos.cpf = "CPF inválido.";
    setErros(novos);
    if (Object.keys(novos).length) return;
    setBuscando(true);
    try {
      const res = await carregar({ email: email.trim(), cpf });
      if (!res?.encontrado) setErros({ geral: res?.erro || "Não encontramos o trabalho." });
    } catch {
      setErros({ geral: "Não foi possível consultar agora. Tente novamente." });
    } finally {
      setBuscando(false);
    }
  }

  function sair() {
    setCredenciais(null);
    setData(null);
    setCpf("");
    setErros({});
  }

  async function onCancelar() {
    if (cancelando || !window.confirm("Cancelar o pedido de correção em análise?")) return;
    setCancelando(true);
    try {
      const res = await cancelar({ data: credenciais });
      if (res?.ok) {
        toast.success("Pedido cancelado.");
        await carregar(credenciais);
      } else toast.error(res?.erro || "Não foi possível cancelar.");
    } finally {
      setCancelando(false);
    }
  }

  if (!data) {
    return (
      <form onSubmit={onEntrar} noValidate className="space-y-4">
        <p className="m-0 text-[0.95rem] text-tinta">
          Encontrou algum erro no <strong>título</strong>, no <strong>nome do apresentador</strong> ou nos <strong>coautores</strong>?
          Informe o <strong>e-mail</strong> e o <strong>CPF</strong> usados na inscrição do trabalho para pedir a correção.
        </p>
        {erros.geral && (
          <p className="jr-alerta jr-alerta-erro m-0" role="alert">
            {erros.geral}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="jr-label">E-mail da inscrição</span>
            <input
              className="jr-input"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErros((a) => ({ ...a, email: undefined, geral: undefined }));
              }}
              aria-invalid={erros.email ? "true" : undefined}
              placeholder="seuemail@exemplo.com"
            />
            {erros.email && <span className="jr-erro">{erros.email}</span>}
          </label>
          <label className="block">
            <span className="jr-label">CPF</span>
            <input
              className="jr-input"
              inputMode="numeric"
              autoComplete="off"
              value={cpf}
              onChange={(e) => {
                setCpf(mascaraCpf(e.target.value));
                setErros((a) => ({ ...a, cpf: undefined, geral: undefined }));
              }}
              aria-invalid={erros.cpf ? "true" : undefined}
              placeholder="000.000.000-00"
            />
            {erros.cpf && <span className="jr-erro">{erros.cpf}</span>}
          </label>
        </div>
        <button type="submit" disabled={buscando} className="jr-botao jr-botao-primario max-sm:w-full">
          {buscando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Search className="h-4 w-4" aria-hidden="true" />}
          Buscar meu trabalho
        </button>
      </form>
    );
  }

  const pendente = data.pedidos.find((p) => p.status === "pendente") || null;
  const ultimo = data.pedidos[0] || null;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="m-0 text-[0.8rem] font-bold uppercase tracking-[0.08em] text-tinta-suave">
            {data.primeiro_nome ? `Olá, ${data.primeiro_nome}! Seu trabalho:` : "Seu trabalho:"}
          </p>
          <strong className="mt-1 block leading-snug text-navy">{data.atual.titulo || "Trabalho sem título"}</strong>
          <span className="block text-[0.85rem] text-tinta-suave">
            {data.atual.nome}
            {data.atual.coautores.length ? ` · coautores: ${juntar(data.atual.coautores)}` : " · sem coautores"}
          </span>
        </div>
        <button type="button" onClick={sair} className="jr-botao jr-botao-contorno !min-h-9 px-3 text-[0.85rem]">
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sair
        </button>
      </div>

      {ultimo && (
        <div className="mt-4 space-y-2 rounded-xl border border-linea bg-fundo/50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[0.8rem] font-bold uppercase tracking-[0.08em] text-tinta-suave">Seu último pedido</span>
            <SeloStatus situacao={SITUACAO[ultimo.status]} texto={ROTULO[ultimo.status]} />
          </div>
          <MudancasPedido pedido={ultimo} />
          <p className="m-0 text-[0.78rem] text-tinta-suave">
            Enviado em {dataBr(ultimo.atualizado_em)}
            {ultimo.decidido_em ? ` · decidido em ${dataBr(ultimo.decidido_em)}` : ""}
          </p>
          {ultimo.status === "aprovada" && (
            <p className="m-0 text-[0.85rem] font-semibold text-[#166b3b]">A inscrição foi corrigida e o certificado sairá com esses dados.</p>
          )}
          {ultimo.status === "recusada" && (
            <p className="m-0 text-[0.85rem] text-[#8a1820]">
              <strong>Pedido recusado.</strong> {ultimo.motivo_recusa ? `Motivo: ${ultimo.motivo_recusa}` : ""}
            </p>
          )}
        </div>
      )}

      {data.aberto ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => setAberto(true)} className="jr-botao jr-botao-primario max-sm:w-full">
            <FilePen className="h-4 w-4" aria-hidden="true" />
            {pendente ? "Editar pedido em análise" : "Solicitar correção"}
          </button>
          {pendente && (
            <button type="button" onClick={onCancelar} disabled={cancelando} className="jr-botao jr-botao-contorno max-sm:w-full">
              {cancelando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
              Cancelar pedido
            </button>
          )}
        </div>
      ) : (
        <p className="m-0 mt-3 text-[0.85rem] text-tinta-suave">{data.motivo_fechado}</p>
      )}

      {aberto && (
        <FormularioCorrecao
          dados={data}
          credenciais={credenciais}
          pendente={pendente}
          onFechar={() => setAberto(false)}
          onEnviado={async () => {
            setAberto(false);
            await carregar(credenciais);
          }}
        />
      )}
    </div>
  );
}
