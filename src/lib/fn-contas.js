import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";

// Usa a remoção nativa do Base44, que também protege o proprietário do app.
export const removerConta = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(1).max(100) }))
  .handler(async ({ data, context }) => {
    if (context.user.role !== "admin") {
      throw Object.assign(new Error("Apenas administradores do aplicativo podem remover contas."), { status: 403 });
    }
    if (data.id === context.user.id) {
      return { ok: false, erro: "Você não pode remover sua própria conta por este painel." };
    }
    const base44 = context.getBase44().asServiceRole;
    const conta = await base44.entities.User.get(data.id);
    try {
      await base44.entities.User.delete(conta.id);
    } catch (error) {
      if (error.status === 403) {
        return { ok: false, erro: "Esta conta é protegida e não pode ser removida. A conta proprietária do aplicativo não pode ser excluída." };
      }
      throw error;
    }
    // Não deixa um perfil de equipe reativar o acesso em um novo cadastro público.
    await base44.entities.Equipe.deleteMany({ email: String(conta.email).trim().toLowerCase() });
    return { ok: true };
  });