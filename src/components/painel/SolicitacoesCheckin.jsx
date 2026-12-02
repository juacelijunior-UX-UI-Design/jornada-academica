import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, Pencil, Save, ScanLine, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { decidirSolicitacaoCheckin, editarSolicitacaoCheckin, listarSolicitacoesCheckin } from "@/lib/fn-checkin";
import { CURSOS, cursoPadrao } from "@/lib/evento";
import { mascaraMatricula, mascaraTelefone } from "@/lib/validacao";

const dataBr = (d) =>
  d
    ? new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(d) ? d : `${d}Z`).toLocaleString("pt-BR", {
        timeZone: "America/Fortaleza",
        dateStyle: "short",
        timeStyle: "short",
      })
    : "";

const telefoneBr = (t) => {
  const d = String(t || "").replace(/\D/g, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t;
};

const SELO = {
  pendente: "bg-[#fff6d9] text-[#7a5800]",
  aprovada: "bg-[#e8f6ee] text-[#166b3b]",
  recusada: "bg-[#fdecee] text-[#c81d28]",
};
const ROTULO = { pendente: "Aguardando", aprovada: "Aprovado", recusada: "Recusado" };

// Janela para corrigir os dados de uma inscrição de monitor.
function EditarMonitor({ inscricao: s, onFechar, onSalvo }) {
  const salvar = useServerFn(editarSolicitacaoCheckin);
  const cursoAtual = s.curso ? cursoPadrao(s.curso) : "";
  const [form, setForm] = useState({
    nome: s.nome || "",
    email: s.email || "",
    telefone: s.telefone ? mascaraTelefone(s.telefone) : "",
    matricula: s.matricula || "",
    curso: cursoAtual,
  });
  const [erros, setErros] = useState({});
  const [enviando, setEnviando] = useState(false);
  const set = (campo, valor) => {
    setForm((f) => ({ ...f, [campo]: valor }));
    setErros((e) => ({ ...e, [campo]: undefined }));
  };
  const opcoesCurso = cursoAtual && !CURSOS.includes(cursoAtual) ? [cursoAtual, ...CURSOS] : CURSOS;

  async function enviar(e) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    try {
      const res = await salvar({ data: { id: s.id, ...form } });
      if (!res?.ok) {
        if (res?.erros) setErros(res.erros);
        else toast.error(res?.erro || "Não foi possível salvar.");
        return;
      }
      toast.success(`Dados de ${form.nome.trim()} atualizados.`);
      onSalvo?.();
      onFechar();
    } catch {
      toast.error("Não foi possível salvar. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  const campo = (id, rotulo, extra = {}) => (
    <div>
      <label htmlFor={`em-${id}`} className="jr-label">
        {rotulo}
      </label>
      <input
        id={`em-${id}`}
        className="jr-input"
        value={form[id]}
        aria-invalid={Boolean(erros[id])}
        onChange={(e) => set(id, extra.mascara ? extra.mascara(e.target.value) : e.target.value)}
        {...extra.attrs}
      />
      {erros[id] && <p className="jr-erro">{erros[id]}</p>}
    </div>
  );

  return (
    <Dialog open onOpenChange={(v) => !v && !enviando && onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-left">
          <DialogTitle className="font-heading text-[1.15rem] text-navy">Editar inscrição de monitor</DialogTitle>
          <DialogDescription className="text-tinta-suave">
            Corrija os dados abaixo.{s.status === "aprovada" ? " O cadastro na equipe também será atualizado." : ""}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={enviar} className="grid gap-3" noValidate>
          {campo("nome", "Nome completo:", { attrs: { maxLength: 150, autoComplete: "off" } })}
          {campo("email", "E-mail:", { attrs: { type: "email", maxLength: 150, autoComplete: "off" } })}
          <div className="grid gap-3 sm:grid-cols-2">
            {campo("telefone", "Telefone (WhatsApp):", { mascara: mascaraTelefone, attrs: { inputMode: "tel", placeholder: "(86) 99999-9999" } })}
            {campo("matricula", "Matrícula:", { mascara: mascaraMatricula, attrs: { inputMode: "numeric" } })}
          </div>
          <div>
            <label htmlFor="em-curso" className="jr-label">
              Curso:
            </label>
            <select id="em-curso" className="jr-input" value={form.curso} onChange={(e) => set("curso", e.target.value)}>
              <option value="">Selecione o curso</option>
              {opcoesCurso.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {erros.curso && <p className="jr-erro">{erros.curso}</p>}
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={onFechar}
              disabled={enviando}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-linea bg-white px-4 font-semibold text-navy hover:bg-fundo disabled:opacity-60"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={enviando}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-navy px-4 font-semibold text-white hover:bg-royal disabled:opacity-60"
            >
              {enviando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
              Salvar alterações
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function BotaoEditar({ onClick, nome }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Editar inscrição de ${nome}`}
      className="inline-flex min-h-10 min-w-0 items-center gap-1.5 rounded-lg border border-linea px-4 font-semibold text-royal transition hover:bg-fundo"
    >
      <Pencil className="h-4 w-4" aria-hidden="true" />
      Editar
    </button>
  );
}

// Pedidos de acesso à equipe de check-in (só o administrador vê e decide).
export default function SolicitacoesCheckin({ onAtualizar }) {
  const carregar = useServerFn(listarSolicitacoesCheckin);
  const decidir = useServerFn(decidirSolicitacaoCheckin);
  const { data, isLoading, refetch } = useQuery({ queryKey: ["solicitacoes-checkin"], queryFn: () => carregar() });
  const [ocupado, setOcupado] = useState(null);
  const [verTodos, setVerTodos] = useState(false);
  const [editando, setEditando] = useState(null);

  async function responder(s, aprovar) {
    if (ocupado) return;
    setOcupado(s.id);
    try {
      const res = await decidir({ data: { id: s.id, aprovar } });
      if (!res?.ok) {
        toast.error(res?.erro || "Não foi possível salvar.");
        return;
      }
      toast.success(aprovar ? `${s.nome} agora pode fazer o check-in.` : `Pedido de ${s.nome} recusado.`);
      await refetch();
      onAtualizar?.();
    } catch {
      toast.error("Não foi possível salvar. Tente novamente.");
    } finally {
      setOcupado(null);
    }
  }

  if (isLoading) {
    return (
      <p className="jr-card flex items-center gap-3 p-5 text-tinta-suave">
        <Loader2 className="h-5 w-5 animate-spin text-royal" aria-hidden="true" />
        Carregando inscrições de monitores…
      </p>
    );
  }
  if (!data?.ok) return null;

  // Editar os dados do pedido: só o administrador (quem só aprova monitores, como a Profª Jessica, não edita).
  const podeEditar = data.pode_editar !== false;
  const pendentes = data.solicitacoes.filter((s) => s.status === "pendente");
  const decididos = data.solicitacoes.filter((s) => s.status !== "pendente");
  const lista = verTodos ? [...pendentes, ...decididos] : pendentes;

  return (
    <section className="jr-card border-t-4 border-amarelo p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-heading text-[1.1rem] font-extrabold text-navy">
            <ScanLine className="h-5 w-5 text-royal" aria-hidden="true" />
            Inscrições de monitores
            {pendentes.length > 0 && (
              <span className="rounded-full bg-amarelo px-2 py-0.5 text-[0.8rem] text-navy">{pendentes.length}</span>
            )}
          </h2>
          <p className="jr-legenda mt-1">
            Alunos que se inscreveram na página "Seja monitor". Aprovado, vira Monitor de Frequência: entra na página
            Check-in com o mesmo e-mail e registra as presenças pelo QR Code.
          </p>
        </div>
        {decididos.length > 0 && (
          <button
            type="button"
            onClick={() => setVerTodos((v) => !v)}
            className="text-[0.9rem] font-semibold text-royal hover:underline"
          >
            {verTodos ? "Mostrar só os pendentes" : `Ver também os já respondidos (${decididos.length})`}
          </button>
        )}
      </div>

      {lista.length === 0 ? (
        <p className="mt-4 text-tinta-suave">Nenhuma inscrição de monitor aguardando aprovação.</p>
      ) : (
        <ul className="mt-4 divide-y divide-linea rounded-lg border border-linea">
          {lista.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <strong className="block break-words text-navy">{s.nome}</strong>
                {/* Cada dado em linha própria, com o seu rótulo. */}
                <dl className="mt-1 space-y-0.5 text-[0.82rem] leading-snug text-tinta-suave">
                  <div className="flex gap-1.5">
                    <dt className="flex-none font-semibold text-navy/70">E-mail:</dt>
                    <dd className="m-0 min-w-0 break-all">{s.email}</dd>
                  </div>
                  {s.matricula && (
                    <div className="flex gap-1.5">
                      <dt className="flex-none font-semibold text-navy/70">Matrícula:</dt>
                      <dd className="m-0">{s.matricula}</dd>
                    </div>
                  )}
                  {s.telefone && (
                    <div className="flex gap-1.5">
                      <dt className="flex-none font-semibold text-navy/70">Telefone:</dt>
                      <dd className="m-0">{telefoneBr(s.telefone)}</dd>
                    </div>
                  )}
                  {s.curso && (
                    <div className="flex gap-1.5">
                      <dt className="flex-none font-semibold text-navy/70">Curso:</dt>
                      <dd className="m-0">{s.curso}</dd>
                    </div>
                  )}
                  {s.cpf && (
                    <div className="flex gap-1.5">
                      <dt className="flex-none font-semibold text-navy/70">CPF:</dt>
                      <dd className="m-0">{s.cpf}</dd>
                    </div>
                  )}
                  <div className="flex gap-1.5">
                    <dt className="flex-none font-semibold text-navy/70">Inscrição:</dt>
                    <dd className="m-0">{dataBr(s.criado_em)}</dd>
                  </div>
                </dl>
              </div>
              {s.status === "pendente" ? (
                <div className={`grid w-full ${podeEditar ? "grid-cols-3" : "grid-cols-2"} gap-2 sm:flex sm:w-auto sm:flex-none [&>button]:justify-center [&>button]:gap-1 [&>button]:whitespace-nowrap [&>button]:px-1 [&>button]:text-center [&>button]:text-[0.8rem] [&>button]:leading-none sm:[&>button]:gap-1.5 sm:[&>button]:px-4 sm:[&>button]:text-[0.9rem] [&_svg]:h-3.5 [&_svg]:w-3.5 [&_svg]:flex-none sm:[&_svg]:h-4 sm:[&_svg]:w-4`}>
                  {podeEditar && <BotaoEditar onClick={() => setEditando(s)} nome={s.nome} />}
                  <button
                    type="button"
                    onClick={() => responder(s, true)}
                    disabled={ocupado === s.id}
                    className="inline-flex min-h-10 min-w-0 items-center gap-1.5 rounded-lg bg-[#1e8e4e] px-4 font-semibold text-white transition hover:bg-[#166b3b] disabled:opacity-60"
                  >
                    {ocupado === s.id ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
                    Aprovar
                  </button>
                  <button
                    type="button"
                    onClick={() => responder(s, false)}
                    disabled={ocupado === s.id}
                    className="inline-flex min-h-10 min-w-0 items-center gap-1.5 rounded-lg border border-linea px-4 font-semibold text-vermelho-texto transition hover:bg-[#fdecee] disabled:opacity-60"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    Recusar
                  </button>
                </div>
              ) : (
                <div className="flex w-full min-w-0 items-center justify-between gap-2 sm:w-auto sm:flex-none sm:justify-start [&>button]:min-h-9 [&>button]:flex-none [&>button]:gap-1 [&>button]:px-3 [&>button]:text-[0.8rem] sm:[&>button]:text-[0.9rem] [&_svg]:h-3.5 [&_svg]:w-3.5 sm:[&_svg]:h-4 sm:[&_svg]:w-4">
                  <span className={`jr-selo min-w-0 ${SELO[s.status]}`}>
                    {ROTULO[s.status]}
                    {s.decidido_em ? ` · ${dataBr(s.decidido_em)}` : ""}
                  </span>
                  {podeEditar && <BotaoEditar onClick={() => setEditando(s)} nome={s.nome} />}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {podeEditar && editando && (
        <EditarMonitor
          inscricao={editando}
          onFechar={() => setEditando(null)}
          onSalvo={async () => {
            await refetch();
            onAtualizar?.();
          }}
        />
      )}
    </section>
  );
}