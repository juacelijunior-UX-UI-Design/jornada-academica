import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { salvarMembro } from "@/lib/fn-equipe";
import { PERFIS, PERFIS_EQUIPE } from "@/lib/perfis";

// Janela para corrigir nome, e-mail, perfil e acesso de um membro da equipe.
export default function EditarMembro({ membro, onFechar, onSalvo }) {
  const salvar = useServerFn(salvarMembro);
  const [form, setForm] = useState({
    nome: membro.nome || "",
    email: membro.email || "",
    perfil: membro.perfil || "monitor",
    ativo: membro.ativo !== false,
  });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const set = (campo, valor) => {
    setForm((f) => ({ ...f, [campo]: valor }));
    setErro("");
  };

  async function enviar(e) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    try {
      const res = await salvar({ data: { id: membro.id, ...form } });
      if (!res?.ok) {
        setErro(res?.erro || "Não foi possível salvar.");
        return;
      }
      toast.success(`Dados de ${form.nome.trim() || form.email} atualizados.`);
      await onSalvo?.();
      onFechar?.();
    } catch {
      setErro("Não foi possível salvar. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && !enviando && onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-left">
          <DialogTitle className="font-heading text-[1.15rem] text-navy">Editar membro da equipe</DialogTitle>
          <DialogDescription className="text-tinta-suave">
            Corrija os dados de {membro.nome || membro.email}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={enviar} className="grid gap-3" noValidate>
          <div>
            <label htmlFor="mb-nome" className="jr-label">
              Nome:
            </label>
            <input
              id="mb-nome"
              className="jr-input"
              value={form.nome}
              maxLength={120}
              autoComplete="off"
              onChange={(e) => set("nome", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="mb-email" className="jr-label">
              E-mail:
            </label>
            <input
              id="mb-email"
              type="email"
              className="jr-input"
              value={form.email}
              maxLength={150}
              autoComplete="off"
              onChange={(e) => set("email", e.target.value)}
            />
            <p className="jr-legenda mt-1">O acesso ao painel usa este e-mail, o mesmo da conta da pessoa.</p>
          </div>
          <div>
            <label htmlFor="mb-perfil" className="jr-label">
              Perfil:
            </label>
            <select id="mb-perfil" className="jr-input" value={form.perfil} onChange={(e) => set("perfil", e.target.value)}>
              {PERFIS_EQUIPE.map((p) => (
                <option key={p} value={p}>
                  {PERFIS[p]}
                </option>
              ))}
            </select>
          </div>
          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-linea px-3.5 py-3">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 flex-none accent-[#011c63]"
              checked={form.ativo}
              onChange={(e) => set("ativo", e.target.checked)}
            />
            <span className="text-[0.9rem] leading-snug text-tinta">
              <strong className="block font-semibold text-navy">Acesso ativo</strong>
              Desmarcado, a pessoa continua cadastrada mas não entra no painel.
            </span>
          </label>
          {erro && <p className="jr-erro">{erro}</p>}
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={onFechar} disabled={enviando} className="jr-botao jr-botao-contorno">
              Cancelar
            </button>
            <button type="submit" disabled={enviando} className="jr-botao jr-botao-primario">
              {enviando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
              Salvar alterações
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}