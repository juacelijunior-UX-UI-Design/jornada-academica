import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Loader2, Trash2, TriangleAlert, UserX } from "lucide-react";
import { removerContasSemInscricao } from "@/lib/fn-equipe";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

// Remove de uma vez as contas do site que não têm inscrição, perfil de equipe nem pedido de monitor.
export default function RemoverSemInscricao({ total = 0, podeRemover = false }) {
  const remover = useServerFn(removerContasSemInscricao);
  const queries = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const [removendo, setRemovendo] = useState(false);
  const [erro, setErro] = useState("");
  const [resultado, setResultado] = useState(null);

  async function confirmar() {
    setErro("");
    setRemovendo(true);
    try {
      const res = await remover();
      if (!res?.ok) setErro(res?.erro || "Não foi possível remover as contas.");
      else {
        setResultado(res);
        setAberto(false);
        await queries.invalidateQueries({ queryKey: ["usuarios-painel"] });
      }
    } catch {
      setErro("Não foi possível remover as contas. Tente novamente.");
    } finally {
      setRemovendo(false);
    }
  }

  return (
    <div className="mt-4 rounded-xl border-2 border-[#f3b7bd] bg-[#fdf3f4] p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-[#c81d28] text-white">
          <UserX className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <strong className="block font-heading text-[1rem] font-extrabold text-navy">Remover contas sem inscrição</strong>
          <p className="m-0 text-[0.88rem] leading-snug text-tinta">
            Apaga o login de quem criou conta no site e não tem inscrição, perfil de equipe nem pedido de monitor. Administradores do app e a sua conta ficam de fora.
          </p>
        </div>
        <button
          type="button"
          onClick={() => { setErro(""); setAberto(true); }}
          disabled={!total || !podeRemover || removendo}
          title={podeRemover ? undefined : "Apenas administradores do aplicativo removem contas."}
          className="jr-botao jr-botao-perigo w-full sm:w-auto"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          {`Remover ${total} conta(s)`}
        </button>
      </div>

      {resultado && (
        <div className={`jr-alerta mt-3 ${resultado.falhas?.length ? "jr-alerta-erro" : "jr-alerta-sucesso"}`} role="status">
          {resultado.falhas?.length ? <TriangleAlert className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" /> : <CheckCircle2 className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />}
          <div>
            <strong>{resultado.removidas}</strong> de <strong>{resultado.total}</strong> conta(s) removida(s).
            {resultado.falhas?.length > 0 && (
              <ul className="m-0 mt-1 list-none p-0 text-[0.85rem]">
                {resultado.falhas.map((f) => <li key={f.email}>{f.email} ({f.erro})</li>)}
              </ul>
            )}
          </div>
        </div>
      )}
      {erro && !aberto && <p className="jr-erro mt-2" role="alert">{erro}</p>}

      <AlertDialog open={aberto} onOpenChange={(v) => { if (!removendo) setAberto(v); }}>
        <AlertDialogContent className="w-11/12 max-w-lg rounded-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Remover {total} conta(s) sem inscrição?</AlertDialogTitle>
            <AlertDialogDescription>
              O login dessas pessoas será apagado do site. Não dá para desfazer, mas elas poderão criar uma conta nova se quiserem.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <p className="text-sm text-tinta">Inscrições, presenças, certificados e a equipe não são afetados: só entram contas sem nada disso.</p>
          {erro && <p role="alert" className="jr-alerta jr-alerta-erro">{erro}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removendo}>Cancelar</AlertDialogCancel>
            <Button type="button" variant="destructive" className="min-h-11" disabled={removendo} onClick={confirmar}>
              {removendo ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
              {removendo ? "Removendo..." : "Sim, remover todas"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
