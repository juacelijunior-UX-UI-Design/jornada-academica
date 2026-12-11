import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";
import { todos, listarTudo } from "@/lib/jornada.server";
import { acessoDe } from "@/lib/painel-equipe.server";

const NEGADO = { ok: false, erro: "Você não tem permissão para validar os monitores." };
const DECISOES = ["aprovado", "recusado", "pendente"];
const minusculo = (v) => String(v || "").trim().toLowerCase();

async function exigirValidador(base44, user) {
  const acesso = await acessoDe(base44, user);
  return acesso.permissoes?.includes("valida_monitores") ? acesso : null;
}

// Monitores da Equipe, com os dados do pedido (curso, matrícula) e quantas presenças cada um registrou.
export const listarServicoMonitores = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    if (!(await exigirValidador(base44, context.user))) return NEGADO;

    const [membros, pedidos, presencas] = await Promise.all([
      todos(base44.entities.Equipe.filter({ perfil: "monitor" })),
      listarTudo(base44.entities.SolicitacaoCheckin, "-created_date"),
      listarTudo(base44.entities.Presenca, "-created_date"),
    ]);
    const pedidoPorEmail = new Map();
    for (const p of pedidos) {
      const chave = minusculo(p.email);
      if (chave && !pedidoPorEmail.has(chave)) pedidoPorEmail.set(chave, p);
    }
    const registros = new Map();
    for (const p of presencas) {
      const chave = minusculo(p.registrado_por_email);
      if (chave) registros.set(chave, (registros.get(chave) || 0) + 1);
    }

    const monitores = membros
      .map((m) => {
        const email = minusculo(m.email);
        const pedido = pedidoPorEmail.get(email);
        return {
          id: m.id,
          nome: m.nome,
          email: m.email,
          ativo: m.ativo !== false,
          curso: pedido?.curso || "",
          matricula: pedido?.matricula || "",
          telefone: pedido?.telefone || "",
          presencas_registradas: registros.get(email) || 0,
          servico: DECISOES.includes(m.servico) ? m.servico : "pendente",
          servico_por: m.servico_por || "",
          servico_em: m.servico_em || null,
        };
      })
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

    return { ok: true, monitores };
  });

// Aprova, recusa ou volta para pendente o serviço de um monitor.
export const decidirServicoMonitor = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const acesso = await exigirValidador(base44, context.user);
    if (!acesso) return NEGADO;

    const decisao = String(data?.decisao || "");
    const ids = (Array.isArray(data?.ids) ? data.ids : [data?.id]).filter(Boolean).slice(0, 200);
    if (!DECISOES.includes(decisao) || !ids.length) return { ok: false, erro: "Pedido inválido." };

    const agora = new Date().toISOString();
    let alterados = 0;
    for (const id of ids) {
      let m;
      try {
        m = await base44.entities.Equipe.get(id);
      } catch {
        m = null;
      }
      if (!m || m.perfil !== "monitor") continue;
      await base44.entities.Equipe.update(id, {
        servico: decisao,
        servico_por: decisao === "pendente" ? "" : acesso.nome || acesso.email,
        servico_por_email: decisao === "pendente" ? "" : minusculo(acesso.email),
        servico_em: decisao === "pendente" ? null : agora,
      });
      alterados += 1;
    }
    return { ok: true, alterados, servico_por: acesso.nome || acesso.email, servico_em: agora };
  });
