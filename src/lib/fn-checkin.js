import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";
import { apenasDigitos, cpfValido, mascararCpf, normalizarTelefone } from "@/lib/validacao";
import { todos, listarTudo } from "@/lib/jornada.server";
import { EMAIL, acessoDe, permitido } from "@/lib/painel-equipe.server";
import { PERFIS_CHAMADA } from "@/lib/perfis";
import { MONITORES_ABERTAS, cursoPadrao } from "@/lib/evento";
import { freio, freioGeral } from "@/lib/seguranca.server";

const MSG_MONITORES_ENCERRADAS = "As inscrições para monitor estão encerradas.";

// Pedidos de acesso à equipe de check-in: a pessoa entra com a própria conta (Google ou e-mail),
// informa nome e CPF, e o administrador aprova. Aprovada, ela vira "Monitor de Frequência".

const emailDe = (user) => String(user?.email || "").trim().toLowerCase();

// Aprovar pedidos de monitor: administrador ou quem tem a permissão "valida_monitores" (ex.: Profª Jessica).
const aprovaMonitores = (acesso) =>
  acesso.perfil === "administrador" || Boolean(acesso.permissoes?.includes("valida_monitores"));

async function pedidoDe(base44, email) {
  const lista = await todos(base44.entities.SolicitacaoCheckin.filter({ email }));
  return lista.sort((a, b) => String(b.created_date).localeCompare(String(a.created_date)))[0] ?? null;
}

// Situação de quem está logado: já liberado, pedido pendente/recusado ou sem pedido.
export const minhaSituacaoCheckin = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    const acesso = await acessoDe(base44, context.user);
    const { perfil, permissoes } = acesso;
    const email = emailDe(context.user);
    const pedido = await pedidoDe(base44, email);
    return {
      liberado: permitido(perfil, PERFIS_CHAMADA) || (permissoes || []).includes("checkin"),
      perfil,
      email,
      // Nome do cadastro da equipe (o mesmo do painel); sem cadastro, o nome da conta.
      nome: acesso.nome || context.user.full_name || "",
      pedido: pedido
        ? {
            status: pedido.status,
            nome: pedido.nome,
            cpf: pedido.cpf ? mascararCpf(pedido.cpf) : "",
            matricula: pedido.matricula || "",
            curso: pedido.curso || "",
            criado_em: pedido.created_date,
          }
        : null,
    };
  });

// Envia (ou reenvia, depois de recusado) o pedido de acesso.
export const solicitarAcessoCheckin = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const { perfil, permissoes } = await acessoDe(base44, context.user);
    if (permitido(perfil, PERFIS_CHAMADA) || (permissoes || []).includes("checkin")) return { ok: true, liberado: true };

    const email = emailDe(context.user);
    const nome = String(data?.nome || "").trim().replace(/\s+/g, " ").slice(0, 150);
    const cpf = apenasDigitos(data?.cpf).slice(0, 11);
    const erros = {};
    if (nome.split(" ").filter(Boolean).length < 2) erros.nome = "Informe nome e sobrenome.";
    else if (/\d/.test(nome)) erros.nome = "O nome não pode ter números.";
    if (!cpfValido(cpf)) erros.cpf = "CPF inválido.";
    if (!data?.aceite) erros.aceite = "Aceite o uso dos dados para continuar.";
    if (Object.keys(erros).length) return { ok: false, erros };

    const atual = await pedidoDe(base44, email);
    if (!MONITORES_ABERTAS && atual?.status !== "pendente") return { ok: false, erro: MSG_MONITORES_ENCERRADAS };
    if (atual?.status === "pendente") {
      await base44.entities.SolicitacaoCheckin.update(atual.id, { nome, cpf });
    } else {
      await base44.entities.SolicitacaoCheckin.create({ nome, email, cpf, status: "pendente" });
    }
    return { ok: true, liberado: false };
  });

// Página pública "Seja monitor": inscrição da equipe de trabalho (sem login).
// Nome, e-mail, matrícula e curso. O administrador aprova no painel; aprovada, a pessoa entra
// com esse mesmo e-mail e já fica como Monitor de Frequência.
export const inscreverMonitor = createServerFn({ method: "POST" }).handler(async ({ data, context }) => {
  if (!MONITORES_ABERTAS) return { ok: false, encerradas: true, erro: MSG_MONITORES_ENCERRADAS };
  const base44 = context.getBase44().asServiceRole;
  if (!(await freio(base44, "monitor:inscricao", 20, 60 * 60 * 1000, "Inscrição de monitor"))) {
    return { ok: false, erro: "Recebemos muitos pedidos deste acesso em pouco tempo. Aguarde alguns minutos e tente novamente." };
  }
  // Freio geral: o mesmo teto somando todos os acessos, para um ataque vindo de muitos endereços.
  if (!(await freioGeral(base44, "monitor:inscricao", 60, 60 * 60 * 1000, "Inscrição de monitor"))) {
    return { ok: false, erro: "Recebemos muitos pedidos em pouco tempo. Aguarde alguns minutos e tente novamente." };
  }
  const nome = String(data?.nome || "").trim().replace(/\s+/g, " ").slice(0, 150);
  const email = String(data?.email || "").trim().toLowerCase().slice(0, 150);
  const telefone = normalizarTelefone(data?.telefone).slice(0, 11);
  const matricula = apenasDigitos(data?.matricula).slice(0, 20);
  const curso = cursoPadrao(data?.curso).slice(0, 100);

  const erros = {};
  if (nome.split(" ").filter(Boolean).length < 2) erros.nome = "Informe nome e sobrenome.";
  else if (/\d/.test(nome)) erros.nome = "O nome não pode ter números.";
  if (!EMAIL.test(email)) erros.email = "E-mail inválido.";
  if (telefone.length < 10) erros.telefone = "Informe o telefone com DDD.";
  if (matricula.length < 4) erros.matricula = "Informe a sua matrícula (somente números).";
  if (curso.length < 3) erros.curso = "Selecione o seu curso.";
  if (!data?.aceite) erros.aceite = "Aceite o uso dos dados para continuar.";
  if (Object.keys(erros).length) return { ok: false, erros };

  // Já faz parte da equipe com esse e-mail: não precisa de nova inscrição.
  const membros = await todos(base44.entities.Equipe.filter({ email }));
  if (membros.some((m) => m.ativo !== false)) return { ok: true, situacao: "ja_equipe" };

  const atual = await pedidoDe(base44, email);
  if (atual?.status === "pendente") {
    await base44.entities.SolicitacaoCheckin.update(atual.id, { nome, telefone, matricula, curso, origem: "monitores" });
    return { ok: true, situacao: "atualizada" };
  }
  await base44.entities.SolicitacaoCheckin.create({ nome, email, telefone, matricula, curso, origem: "monitores", status: "pendente" });
  return { ok: true, situacao: "nova" };
});

// Painel do administrador: pedidos de acesso ao check-in.
export const listarSolicitacoesCheckin = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    const acesso = await acessoDe(base44, context.user);
    if (!aprovaMonitores(acesso)) return { ok: false, erro: "Você não tem permissão para aprovar monitores." };
    const lista = await listarTudo(base44.entities.SolicitacaoCheckin, "-created_date");
    return {
      ok: true,
      pode_editar: acesso.perfil === "administrador",
      solicitacoes: lista.map((s) => ({
        id: s.id,
        nome: s.nome,
        email: s.email,
        cpf: s.cpf ? mascararCpf(s.cpf) : "",
        telefone: s.telefone || "",
        matricula: s.matricula || "",
        curso: s.curso || "",
        origem: s.origem || (s.cpf ? "checkin" : "monitores"),
        status: s.status,
        criado_em: s.created_date,
        decidido_por: s.decidido_por || "",
        decidido_em: s.decidido_em || "",
      })),
    };
  });

// Corrige os dados de uma inscrição de monitor (só o administrador).
// Se o pedido já foi aprovado, o cadastro na equipe acompanha o nome e o e-mail novos.
export const editarSolicitacaoCheckin = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const { perfil } = await acessoDe(base44, context.user);
    if (perfil !== "administrador") return { ok: false, erro: "Apenas administradores editam as inscrições de monitores." };
    if (!data?.id) return { ok: false, erro: "Inscrição inválida." };

    let s = null;
    try {
      s = await base44.entities.SolicitacaoCheckin.get(data.id);
    } catch {
      s = null;
    }
    if (!s) return { ok: false, erro: "Inscrição não encontrada." };

    const nome = String(data?.nome || "").trim().replace(/\s+/g, " ").slice(0, 150);
    const email = String(data?.email || "").trim().toLowerCase().slice(0, 150);
    const telefone = normalizarTelefone(data?.telefone).slice(0, 11);
    const matricula = apenasDigitos(data?.matricula).slice(0, 20);
    const curso = cursoPadrao(data?.curso).slice(0, 100);

    const erros = {};
    if (nome.split(" ").filter(Boolean).length < 2) erros.nome = "Informe nome e sobrenome.";
    else if (/\d/.test(nome)) erros.nome = "O nome não pode ter números.";
    if (!EMAIL.test(email)) erros.email = "E-mail inválido.";
    if (telefone && telefone.length < 10) erros.telefone = "Informe o telefone com DDD.";
    if (matricula && matricula.length < 4) erros.matricula = "Matrícula muito curta (somente números).";
    if (Object.keys(erros).length) return { ok: false, erros };

    const emailAntigo = String(s.email || "").toLowerCase();
    if (email !== emailAntigo) {
      const outros = (await todos(base44.entities.SolicitacaoCheckin.filter({ email }))).filter((x) => x.id !== s.id);
      if (outros.length) return { ok: false, erros: { email: "Já existe uma inscrição de monitor com este e-mail." } };
    }

    await base44.entities.SolicitacaoCheckin.update(s.id, { nome, email, telefone, matricula, curso });

    if (s.status === "aprovada") {
      const membros = await todos(base44.entities.Equipe.filter({ email: emailAntigo }));
      for (const m of membros) {
        await base44.entities.Equipe.update(m.id, { nome, email });
      }
    }
    return { ok: true };
  });

// Aprova (vira Monitor de Frequência) ou recusa um pedido.
export const decidirSolicitacaoCheckin = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const acesso = await acessoDe(base44, context.user);
    if (!aprovaMonitores(acesso)) return { ok: false, erro: "Você não tem permissão para aprovar monitores." };
    if (!data?.id) return { ok: false, erro: "Pedido inválido." };

    let s = null;
    try {
      s = await base44.entities.SolicitacaoCheckin.get(data.id);
    } catch {
      s = null;
    }
    if (!s) return { ok: false, erro: "Pedido não encontrado." };

    const aprovar = data.aprovar === true;
    if (aprovar) {
      const email = String(s.email).toLowerCase();
      const membros = await todos(base44.entities.Equipe.filter({ email }));
      const existente = membros[0];
      if (!existente) {
        await base44.entities.Equipe.create({ nome: s.nome, email, perfil: "monitor", ativo: true });
      } else if (existente.ativo === false) {
        // Reativa sem rebaixar quem já tinha um perfil maior (professor, suporte...).
        await base44.entities.Equipe.update(existente.id, { ativo: true });
      }
    }

    await base44.entities.SolicitacaoCheckin.update(s.id, {
      status: aprovar ? "aprovada" : "recusada",
      decidido_por: String(context.user?.email || ""),
      decidido_em: new Date().toISOString(),
    });
    return { ok: true, status: aprovar ? "aprovada" : "recusada" };
  });