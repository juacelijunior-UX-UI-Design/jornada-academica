import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";
import { apenasDigitos, cpfValido, mascararCpf } from "@/lib/validacao";
import { todos, listarTudo } from "@/lib/jornada.server";
import { exigirCheckin } from "@/lib/painel-equipe.server";
import { PERFIS_CHAMADA } from "@/lib/perfis";
import { apresentacaoDe } from "@/lib/cronograma";
import {
  conteudoQr,
  enviarConfirmacao,
  garantirToken,
  localizarPorQr,
  participantePorEmail,
  registrarPresencaUnica,
} from "@/lib/ingresso.server";

// Ingresso do participante logado (localizado pelo e-mail da conta, o mesmo da inscrição).
export const meuIngresso = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    const p = await participantePorEmail(base44, context.user.email);
    if (!p) return { encontrado: false, email: context.user.email };
    const comToken = await garantirToken(base44, p);
    return {
      encontrado: true,
      inscricao: {
        nome: comToken.nome,
        titulo: comToken.titulo || "",
        cpf: mascararCpf(comToken.cpf),
        qr: conteudoQr(comToken),
        tipo: comToken.tipo,
        email: comToken.email,
        telefone: comToken.telefone,
        matricula: comToken.matricula || "",
        instituicao: comToken.instituicao || "",
        curso: comToken.curso || "",
        disciplina: comToken.disciplina || "",
        formato: comToken.formato,
        resumo: comToken.resumo || "",
        arquivo_nome: comToken.arquivo_nome || "",
        coautores: comToken.coautores || [],
        criado_em: comToken.created_date,
      },
    };
  });

// Envio do ingresso por e-mail: só para o endereço da PRÓPRIA conta logada.
// O destinatário nunca vem do pedido, então esta rota não serve para mandar e-mail a terceiros.
export const enviarMeuIngresso = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    const email = String(context.user?.email || "").trim().toLowerCase();
    if (!email) return { ok: false, erro: "Entre com o e-mail usado na inscrição." };

    const p = await participantePorEmail(base44, email);
    if (!p) return { ok: false, erro: "Não encontramos uma inscrição com o e-mail da sua conta." };
    // Confere de novo: o e-mail do registro tem de ser o da conta (a mesma regra da busca acima).
    if (String(p.email || "").trim().toLowerCase() !== email) {
      return { ok: false, erro: "Não encontramos uma inscrição com o e-mail da sua conta." };
    }

    const enviado = await enviarConfirmacao(base44, p);
    if (!enviado) return { ok: false, erro: "Não foi possível enviar agora. Tente de novo em alguns minutos." };
    return { ok: true, email };
  });

// Dados da tela de check-in: atividades e presenças já registradas.
export const carregarCheckin = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    await exigirCheckin(base44, context.user, PERFIS_CHAMADA);
    const [sessoes, presencas, participantes] = await Promise.all([
      listarTudo(base44.entities.Sessao, "data"),
      listarTudo(base44.entities.Presenca, "-created_date"),
      listarTudo(base44.entities.Participante, "nome"),
    ]);
    const porId = new Map(participantes.map((p) => [p.id, p]));
    const categoria = (p) =>
      !p ? "" : p.tipo === "participante" ? "Ouvinte" : p.tipo === "externo" ? "Apresentador (externo)" : "Apresentador";
    return {
      sessoes: sessoes.map((s) => ({
        id: s.id,
        titulo: s.titulo,
        data: s.data,
        hora_inicio: s.hora_inicio,
        hora_fim: s.hora_fim,
      })),
      registros: presencas.map((r) => ({
        id: r.id,
        sessao_id: r.sessao_id,
        nome: porId.get(r.participante_id)?.nome || "Participante removido",
        categoria: categoria(porId.get(r.participante_id)),
        metodo: r.metodo || "",
        hora: r.created_date,
        registrado_por: r.registrado_por || "",
        status: "Presente",
      })),
    };
  });

// Check-in por QR Code (ou CPF digitado). Nunca duplica a presença.
export const registrarCheckin = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    await exigirCheckin(base44, context.user, PERFIS_CHAMADA);

    const sessaoId = String(data?.sessao_id || "").slice(0, 60);
    if (!sessaoId) return { ok: false, erro: "Selecione a atividade." };

    let participante = null;
    const metodo = data?.qr ? "qr" : "cpf";
    if (data?.qr) {
      const r = await localizarPorQr(base44, data.qr);
      if (r.erro) return { ok: false, erro: r.erro };
      participante = r.p;
    } else if (data?.cpf) {
      const cpf = apenasDigitos(data.cpf).slice(0, 11);
      if (!cpfValido(cpf)) return { ok: false, erro: "CPF inválido." };
      participante = (await todos(base44.entities.Participante.filter({ cpf })))[0];
      if (!participante) return { ok: false, erro: "CPF não inscrito na Jornada." };
    } else {
      return { ok: false, erro: "Informe o QR Code ou o CPF." };
    }

    const r = await registrarPresencaUnica(base44, context.user, participante, sessaoId, metodo);
    if (r.erro) return { ok: false, erro: r.erro };
    // Quem submeteu trabalho (aprovado) é orientado a ir para a sala da apresentação.
    const ehApresentador = participante.tipo !== "participante" && participante.avaliacao !== "negado";
    const ap = ehApresentador ? apresentacaoDe(participante.id) : null;
    return {
      ok: true,
      novo: r.novo,
      nome: participante.nome,
      hora: r.hora,
      apresentador: ehApresentador
        ? { titulo: participante.titulo || "", local: ap?.local || "", dia: ap?.dia || "" }
        : null,
    };
  });