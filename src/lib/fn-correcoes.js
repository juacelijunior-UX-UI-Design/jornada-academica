import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";
import { todos, listarTudo } from "@/lib/jornada.server";
import { acessoDe, permitido } from "@/lib/painel-equipe.server";
import { apenasDigitos } from "@/lib/validacao";
import { PERFIS_GESTAO } from "@/lib/perfis";
import { MAX_COAUTORES, PRAZO_CORRECOES, correcoesAbertas, cursoPadrao } from "@/lib/evento";

// Pedidos de correção do trabalho: quem submeteu pede, na página "Correção do trabalho" (e-mail e CPF, sem login), para corrigir o título,
// o nome do apresentador ou os coautores. Nada muda no cadastro até a administração ou o suporte aprovar.
// O certificado é montado com os dados atuais da inscrição, então a correção aprovada já sai nele.

const PRAZO_BR = PRAZO_CORRECOES.split("-").reverse().join("/");
const MSG_ENCERRADO = `Os pedidos de correção foram encerrados em ${PRAZO_BR}.`;

const limpo = (v, max) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, max);
const chave = (v) =>
  String(v || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
const ehSubmissao = (p) => Boolean(p) && p.tipo !== "participante";
const listaLimpa = (l) => (Array.isArray(l) ? l.map((n) => limpo(n, 150)).filter(Boolean) : []);
const mesmaLista = (a, b) => a.length === b.length && a.every((n, i) => n === b[i]);

function resumoPedido(s) {
  return {
    id: s.id,
    status: s.status,
    nome_atual: s.nome_atual || "",
    titulo_atual: s.titulo_atual || "",
    coautores_atual: listaLimpa(s.coautores_atual),
    nome_novo: s.nome_novo || "",
    titulo_novo: s.titulo_novo || "",
    coautores_novo: listaLimpa(s.coautores_novo),
    justificativa: s.justificativa || "",
    motivo_recusa: s.motivo_recusa || "",
    criado_em: s.created_date || "",
    atualizado_em: s.updated_date || s.created_date || "",
    decidido_em: s.decidido_em || "",
  };
}

// O que o certificado mostra hoje (para preencher o formulário).
const dadosAtuais = (p) => ({
  nome: limpo(p.nome, 150),
  titulo: limpo(p.titulo, 200),
  coautores: listaLimpa(p.coautores),
});

// Identificação pública (sem login): e-mail e CPF da inscrição, juntos. Nunca revela se um CPF existe.
const NAO_ENCONTRADO = "Não encontramos um trabalho submetido com esse e-mail e CPF. Use os mesmos dados da inscrição.";
async function localizar(base44, data) {
  const cpf = apenasDigitos(data?.cpf);
  const email = String(data?.email || "").trim().toLowerCase();
  if (cpf.length !== 11 || !email) return null;
  const lista = await todos(base44.entities.Participante.filter({ cpf }));
  return lista.find((p) => String(p.email || "").trim().toLowerCase() === email && ehSubmissao(p)) || null;
}

// Página "Correção do trabalho": dados atuais do trabalho e os pedidos já feitos.
export const consultarCorrecao = createServerFn({ method: "POST" }).handler(async ({ data, context }) => {
  const base44 = context.getBase44().asServiceRole;
  const p = await localizar(base44, data);
  if (!p) return { encontrado: false, erro: NAO_ENCONTRADO };
  const pedidos = (await todos(base44.entities.SolicitacaoCorrecao.filter({ participante_id: p.id }))).sort((a, b) =>
    String(b.created_date || "").localeCompare(String(a.created_date || "")),
  );
  const negado = p.avaliacao === "negado";
  return {
    encontrado: true,
    primeiro_nome: limpo(p.nome, 150).split(" ")[0] || "",
    aberto: correcoesAbertas() && !negado,
    motivo_fechado: negado ? "Trabalhos recusados não recebem certificado de apresentação." : correcoesAbertas() ? "" : MSG_ENCERRADO,
    prazo: PRAZO_CORRECOES,
    atual: dadosAtuais(p),
    max_coautores: MAX_COAUTORES,
    pedidos: pedidos.slice(0, 5).map(resumoPedido),
  };
});

// Envia (ou substitui, se ainda estiver em análise) o pedido de correção.
export const solicitarCorrecao = createServerFn({ method: "POST" }).handler(async ({ data, context }) => {
  const base44 = context.getBase44().asServiceRole;
  const p = await localizar(base44, data);
  if (!p) return { ok: false, erro: NAO_ENCONTRADO };
  if (p.avaliacao === "negado") return { ok: false, erro: "Trabalhos recusados não recebem certificado de apresentação." };
  if (!correcoesAbertas()) return { ok: false, erro: MSG_ENCERRADO };

  const nome = limpo(data?.nome, 150);
  const titulo = limpo(data?.titulo, 200);
  const coautores = [];
  const vistos = new Set([chave(nome)]);
  for (const n of listaLimpa(data?.coautores)) {
    const k = chave(n);
    if (vistos.has(k)) continue; // tira repetidos e o próprio apresentador
    vistos.add(k);
    coautores.push(n);
  }
  const justificativa = limpo(data?.justificativa, 500);

  const atual = dadosAtuais(p);
  const jaTinha = new Set(atual.coautores.map(chave)); // nomes antigos passam como estão
  const erros = {};
  if (nome.split(" ").filter(Boolean).length < 2) erros.nome = "Informe nome e sobrenome.";
  else if (/\d/.test(nome)) erros.nome = "O nome não pode ter números.";
  if (titulo.length < 5) erros.titulo = "Informe o título do trabalho.";
  if (coautores.length > MAX_COAUTORES) erros.coautores = `No máximo ${MAX_COAUTORES} coautores.`;
  else if (coautores.some((n) => !jaTinha.has(chave(n)) && (/\d/.test(n) || n.split(" ").filter(Boolean).length < 2)))
    erros.coautores = "Escreva o nome e o sobrenome de cada coautor, um por linha, sem números.";
  if (Object.keys(erros).length) return { ok: false, erros };

  if (nome === atual.nome && titulo === atual.titulo && mesmaLista(coautores, atual.coautores)) {
    return { ok: false, erro: "Nada foi alterado. Mude o título, o nome ou os coautores antes de enviar." };
  }

  const registro = {
    participante_id: p.id,
    email: String(p.email || "").trim().toLowerCase(),
    nome_atual: atual.nome,
    titulo_atual: atual.titulo,
    coautores_atual: atual.coautores,
    nome_novo: nome,
    titulo_novo: titulo,
    coautores_novo: coautores,
    justificativa,
    status: "pendente",
  };
  const pendente = (await todos(base44.entities.SolicitacaoCorrecao.filter({ participante_id: p.id, status: "pendente" })))[0];
  if (pendente) await base44.entities.SolicitacaoCorrecao.update(pendente.id, registro);
  else await base44.entities.SolicitacaoCorrecao.create(registro);
  return { ok: true, substituido: Boolean(pendente) };
});

// Cancela o pedido que ainda está em análise.
export const cancelarCorrecao = createServerFn({ method: "POST" }).handler(async ({ data, context }) => {
  const base44 = context.getBase44().asServiceRole;
  const p = await localizar(base44, data);
  if (!p) return { ok: false, erro: NAO_ENCONTRADO };
  const pendentes = await todos(base44.entities.SolicitacaoCorrecao.filter({ participante_id: p.id, status: "pendente" }));
  for (const s of pendentes) await base44.entities.SolicitacaoCorrecao.delete(s.id);
  return { ok: true };
});

async function exigirGestao(base44, user) {
  const acesso = await acessoDe(base44, user);
  return permitido(acesso.perfil, PERFIS_GESTAO);
}

// Painel (administração e suporte): todos os pedidos, com os dados atuais de cada trabalho.
export const listarCorrecoes = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    if (!(await exigirGestao(base44, context.user))) return { ok: false, erro: "Apenas administração e suporte veem os pedidos de correção." };
    const [pedidos, inscritos] = await Promise.all([
      listarTudo(base44.entities.SolicitacaoCorrecao, "-created_date"),
      listarTudo(base44.entities.Participante, "-created_date"),
    ]);
    const porId = new Map(inscritos.map((p) => [p.id, p]));
    return {
      ok: true,
      prazo: PRAZO_CORRECOES,
      aberto: correcoesAbertas(),
      pedidos: pedidos.map((s) => {
        const p = porId.get(s.participante_id);
        return {
          ...resumoPedido(s),
          email: s.email || "",
          decidido_por: s.decidido_por || "",
          existe: Boolean(p),
          atual: p ? dadosAtuais(p) : null,
          curso: p ? cursoPadrao(p.curso || "") : "",
          disciplina: p?.disciplina || "",
          formato: p?.formato || "",
          apresentou: p?.apresentou === true,
        };
      }),
    };
  });

// Aprova (atualiza o cadastro do trabalho) ou recusa um pedido.
export const decidirCorrecao = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    if (!(await exigirGestao(base44, context.user))) return { ok: false, erro: "Apenas administração e suporte decidem os pedidos de correção." };
    let s = null;
    try {
      s = await base44.entities.SolicitacaoCorrecao.get(String(data?.id || ""));
    } catch {
      s = null;
    }
    if (!s) return { ok: false, erro: "Pedido não encontrado." };
    if (s.status !== "pendente") return { ok: false, erro: "Este pedido já foi decidido." };

    const aprovar = data?.aprovar === true;
    if (aprovar) {
      let p = null;
      try {
        p = await base44.entities.Participante.get(s.participante_id);
      } catch {
        p = null;
      }
      if (!p) return { ok: false, erro: "A inscrição deste trabalho não existe mais." };
      const novo = { nome: limpo(s.nome_novo, 150), titulo: limpo(s.titulo_novo, 200), coautores: listaLimpa(s.coautores_novo) };
      await base44.entities.Participante.update(p.id, novo);
      // O certificado já emitido guarda o nome: acompanha a correção.
      if (novo.nome !== limpo(p.nome, 150)) {
        const certs = await todos(base44.entities.Certificado.filter({ participante_id: p.id }));
        for (const c of certs) await base44.entities.Certificado.update(c.id, { nome: novo.nome });
      }
    }
    await base44.entities.SolicitacaoCorrecao.update(s.id, {
      status: aprovar ? "aprovada" : "recusada",
      motivo_recusa: aprovar ? "" : limpo(data?.motivo, 500),
      decidido_por: String(context.user?.email || ""),
      decidido_em: new Date().toISOString(),
    });
    return { ok: true, status: aprovar ? "aprovada" : "recusada" };
  });
