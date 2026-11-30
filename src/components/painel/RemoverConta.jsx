import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { removerConta } from "@/lib/fn-contas";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";

export default function RemoverConta({ conta, propria }) {
  const [aberto, setAberto] = useState(false);
  const remover = useServerFn(removerConta);
  const queries = useQueryClient();
  const mutation = useMutation({
    mutationFn: async () => {
      const resultado = await remover({ data: { id: conta.id } });
      if (!resultado?.ok) throw new Error(resultado?.erro || "Não foi possível remover esta conta.");
    },
    onSuccess: async () => {
      setAberto(false);
      toast.success("Conta removida do site.");
      await queries.invalidateQueries({ queryKey: ["usuarios-painel"] });
    },
  });
  return (
    <AlertDialog open={aberto} onOpenChange={(valor) => { if (!mutation.isPending) { mutation.reset(); setAberto(valor); } }}>
      <AlertDialogTrigger asChild>
        <button
          type="button"
          disabled={propria}
          aria-label={`Remover a conta de ${conta.nome || conta.email}`}
          title={propria ? "Você não pode remover sua própria conta neste painel." : `Remover a conta de ${conta.nome || conta.email}`}
          className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#f3b7bd] bg-white px-3 text-[0.88rem] font-semibold text-[#c81d28] transition hover:bg-[#fdecee] disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" /> Remover
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent className="w-11/12 max-w-lg rounded-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>Remover esta conta?</AlertDialogTitle>
          <AlertDialogDescription>Conta de <strong>{conta.nome || "Sem nome"}</strong>: <span className="break-all">{conta.email}</span>.</AlertDialogDescription>
        </AlertDialogHeader>
        <p className="text-sm text-tinta">O login será removido e o perfil de equipe também. Inscrições, presenças e certificados serão mantidos.</p>
        <p className="text-sm text-tinta-suave">Como o site é público, a pessoa poderá se cadastrar novamente, sem recuperar o perfil de equipe. A conta proprietária do aplicativo é protegida.</p>
        {mutation.isError && <p role="alert" className="jr-alerta jr-alerta-erro">{mutation.error?.message || "Não foi possível remover. Tente novamente."}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>Cancelar</AlertDialogCancel>
          <Button type="button" variant="destructive" className="min-h-11" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
            {mutation.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
            {mutation.isPending ? "Removendo..." : "Sim, remover conta"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}