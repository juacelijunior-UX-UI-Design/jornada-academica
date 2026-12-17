import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";
import { todos, listarTudo } from "@/lib/jornada.server";
import { acessoDe, permitido } from "@/lib/painel-equipe.server";
import { apenasDigitos } from "@/lib/validacao";
import { PERFIS_GESTAO } from "@/lib/perfis";
import { MAX_COAUTORES, PRAZO_CORRECOES, correcoesAbertas, cursoPadrao } from "@/lib/evento";
import { emailDaSessao, falhaIdentificacao, freio, modoProtegido } from "@/lib/seguranca.server";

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

// ---- Parecer da recusa por e-mail ----
const escapar = (v) =>
  String(v || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ASSUNTO_PARECER = "6ª Jornada Acadêmica UNINASSAU – Parecer do seu pedido de correção do trabalho";

function linhaMudanca(rotulo, antes, depois) {
  if (antes === depois) return "";
  const td = 'style="padding:8px 10px;border-top:1px solid #d5dbea;vertical-align:top;font-size:14px;line-height:1.45"';
  return `<tr><td ${td}><strong>${rotulo}</strong></td><td ${td}>${escapar(antes) || "—"}</td><td ${td}>${escapar(depois) || "—"}</td></tr>`;
}

function htmlParecer(s, p) {
  const nome = escapar(limpo(p?.nome || s.nome_atual, 150) || "participante");
  const titulo = escapar(limpo(p?.titulo || s.titulo_atual, 200) || "sem título");
  const motivo = escapar(limpo(s.motivo_recusa, 500));
  const linhas = [
    linhaMudanca("Apresentador(a)", s.nome_atual || "", s.nome_novo || ""),
    linhaMudanca("Título", s.titulo_atual || "", s.titulo_novo || ""),
    linhaMudanca("Coautores", listaLimpa(s.coautores_atual).join("; "), listaLimpa(s.coautores_novo).join("; ")),
  ].join("");
  const th = 'style="padding:8px 10px;text-align:left;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#fff"';
  const par = 'style="margin:0 0 14px;font-size:15px;line-height:1.6"';
  const site = "https://6jornadaacaduninassau.com";
  const aberto = correcoesAbertas();
  return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#1a1f36">
  <div style="background:#011c63;border-bottom:4px solid #ffcb0c;padding:18px 22px;border-radius:12px 12px 0 0">
    <p style="margin:0;color:#ffcb0c;font-weight:bold;font-size:13px;letter-spacing:.08em">6ª JORNADA ACADÊMICA · UNINASSAU TERESINA</p>
    <h1 style="margin:6px 0 0;color:#fff;font-size:21px">Parecer do seu pedido de correção</h1>
  </div>
  <div style="border:1px solid #d5dbea;border-top:0;padding:22px;border-radius:0 0 12px 12px">
    <p style="margin:0 0 14px;font-size:15px">Prezado(a) ${nome},</p>
    <p ${par}>Informamos que o pedido de correção do trabalho <strong>“${titulo}”</strong> foi analisado pela Comissão Organizadora e <strong>não foi aprovado</strong>. Os dados da inscrição continuam como estavam.</p>
    <div style="margin:0 0 16px;background:#fdecee;border-left:4px solid #c62832;padding:12px 14px;border-radius:0 8px 8px 0">
      <p style="margin:0 0 4px;font-size:12px;font-weight:bold;letter-spacing:.06em;text-transform:uppercase;color:#8a1820">Parecer da comissão</p>
      <p style="margin:0;font-size:15px;line-height:1.55">${motivo || "O pedido não atende às normas do evento para correção dos dados do trabalho."}</p>
    </div>
    ${linhas ? `<p style="margin:0 0 6px;font-size:14px;font-weight:bold;color:#011c63">O que foi pedido</p>
    <table style="width:100%;border-collapse:collapse;border:1px solid #d5dbea;margin:0 0 16px">
      <tr style="background:#011c63"><th ${th}>Campo</th><th ${th}>Como está</th><th ${th}>Pedido</th></tr>${linhas}
    </table>` : ""}
    ${aberto ? `<p ${par}>Você pode enviar um <strong>novo pedido, já com os ajustes indicados, até ${PRAZO_BR}, às 23:59</strong>, informando o mesmo e-mail e CPF da inscrição:</p>
    <p style="margin:0 0 16px;text-align:center"><a href="${site}/correcao" style="display:inline-block;background:#ffcb0c;color:#011c63;font-weight:bold;text-decoration:none;padding:13px 24px;border-radius:10px;font-size:16px">Fazer novo pedido de correção</a></p>` : ""}
    <p ${par}>Em caso de dúvidas, entre em contato com a organização do evento.</p>
    <p style="margin:18px 0 0;font-size:15px;line-height:1.5">Atenciosamente,<br><strong>Comissão Organizadora</strong><br>6ª Jornada Acadêmica – UNINASSAU Teresina<br><a href="${site}" style="color:#0040ce">6jornadaacaduninassau.com</a></p>
  </div>
</div>`;
}

// Envia o parecer ao e-mail da inscrição (ou do pedido) e registra o resultado no pedido.
async function enviarParecer(base44, s) {
  let p = null;
  try {
    p = await base44.entities.Participante.get(s.participante_id);
  } catch {
    p = null;
  }
  const para = String(p?.email || s.email || "").trim();
  let ok = false;
  let erro = "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(para)) erro = "E-mail inválido na inscrição.";
  else {
    try {
      const { enviarPorGmail } = await import("@/lib/gmail.server");
      ok = await enviarPorGmail(base44, { para, assunto: ASSUNTO_PARECER, html: htmlParecer(s, p) });
      if (!ok) erro = "O Gmail recusou o envio.";
    } catch {
      erro = "Não foi possível conectar ao Gmail.";
    }
  }
  await base44.entities.SolicitacaoCorrecao.update(s.id, ok ? { parecer_enviado_em: new Date().toISOString(), parecer_erro: "" } : { parecer_erro: erro });
  return { ok, erro };
}

// O que o certificado mostra hoje (para preencher o formulário).
const dadosAtuais = (p) => ({
  nome: limpo(p.nome, 150),
  titulo: limpo(p.titulo, 200),
  coautores: listaLimpa(p.coautores),
});

// Identificação pública (sem login): e-mail e CPF da inscrição, juntos. Nunca revela se um CPF existe.
const NAO_ENCONTRADO = "Não encontramos um trabalho submetido com esse e-mail e CPF. Use os mesmos dados da inscrição.";
const MSG_PROTEGIDO =
  "Por segurança, a consulta está temporariamente disponível só para quem entra com a conta. Clique em Entrar (no topo do site), use o mesmo e-mail da inscrição e tente de novo.";
async function localizar(base44, data, context) {
  const cpf = apenasDigitos(data?.cpf);
  const email = String(data?.email || "").trim().toLowerCase();
  if (cpf.length !== 11 || !email) return null;
  // Sob ataque distribuído (modo protegido), só consulta quem entrou com a conta do mesmo e-mail.
  if ((await modoProtegido(base44, "correcao")) && (await emailDaSessao(context)) !== email) return { protegido: true };
  const lista = await todos(base44.entities.Participante.filter({ cpf }));
  const achado = lista.find((p) => String(p.email || "").trim().toLowerCase() === email && ehSubmissao(p)) || null;
  if (!achado) await falhaIdentificacao(base44, "correcao", "E-mail e CPF não conferem com um trabalho inscrito");
  return achado;
}

// Página "Correção do trabalho": dados atuais do trabalho e os pedidos já feitos.
export const consultarCorrecao = createServerFn({ method: "POST" }).handler(async ({ data, context }) => {
  const base44 = context.getBase44().asServiceRole;
  if (!(await freio(base44, "correcao:consultar", 300, 60 * 60 * 1000, "Consulta de correção do trabalho"))) {
    return { encontrado: false, erro: NAO_ENCONTRADO };
  }
  const p = await localizar(base44, data, context);
  if (p?.protegido) return { encontrado: false, erro: MSG_PROTEGIDO };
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
  if (!(await freio(base44, "correcao:solicitar", 60, 60 * 60 * 1000, "Pedido de correção do trabalho"))) {
    return { ok: false, erro: "Recebemos muitos pedidos deste acesso em pouco tempo. Aguarde alguns minutos e tente novamente." };
  }
  const p = await localizar(base44, data, context);
  if (p?.protegido) return { ok: false, erro: MSG_PROTEGIDO };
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
  if (!(await freio(base44, "correcao:cancelar", 60, 60 * 60 * 1000, "Cancelamento de pedido de correção"))) {
    return { ok: false, erro: "Recebemos muitos pedidos deste acesso em pouco tempo. Aguarde alguns minutos e tente novamente." };
  }
  // Depois do prazo, nada muda nos pedidos (a decisão fica só com a administração e o suporte).
  if (!correcoesAbertas()) return { ok: false, erro: MSG_ENCERRADO };
  const p = await localizar(base44, data, context);
  if (p?.protegido) return { ok: false, erro: MSG_PROTEGIDO };
  if (!p) {
    await falhaIdentificacao(base44, "correcao", "E-mail e CPF não conferem com um trabalho inscrito");
    return { ok: false, erro: NAO_ENCONTRADO };
  }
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
          parecer_enviado_em: s.parecer_enviado_em || "",
          parecer_erro: s.parecer_erro || "",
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
    const decisao = {
      status: aprovar ? "aprovada" : "recusada",
      motivo_recusa: aprovar ? "" : limpo(data?.motivo, 500),
      decidido_por: String(context.user?.email || ""),
      decidido_em: new Date().toISOString(),
    };
    await base44.entities.SolicitacaoCorrecao.update(s.id, decisao);
    if (aprovar) return { ok: true, status: "aprovada" };
    // Recusa: o parecer vai por e-mail para quem pediu.
    const envio = await enviarParecer(base44, { ...s, ...decisao });
    return { ok: true, status: "recusada", email_enviado: envio.ok, email_erro: envio.erro };
  });

// Reenvia o e-mail com o parecer de um pedido recusado.
export const reenviarParecer = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    if (!(await exigirGestao(base44, context.user))) return { ok: false, erro: "Apenas administração e suporte enviam o parecer." };
    let s = null;
    try {
      s = await base44.entities.SolicitacaoCorrecao.get(String(data?.id || ""));
    } catch {
      s = null;
    }
    if (!s) return { ok: false, erro: "Pedido não encontrado." };
    if (s.status !== "recusada") return { ok: false, erro: "Só pedidos recusados recebem o parecer por e-mail." };
    const envio = await enviarParecer(base44, s);
    return envio.ok ? { ok: true } : { ok: false, erro: envio.erro };
  });

// Edita o parecer de um pedido recusado; com reenviar = true, manda o novo parecer por e-mail.
export const editarParecer = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    if (!(await exigirGestao(base44, context.user))) return { ok: false, erro: "Apenas administração e suporte editam o parecer." };
    let s = null;
    try {
      s = await base44.entities.SolicitacaoCorrecao.get(String(data?.id || ""));
    } catch {
      s = null;
    }
    if (!s) return { ok: false, erro: "Pedido não encontrado." };
    if (s.status !== "recusada") return { ok: false, erro: "Só pedidos recusados têm parecer." };
    const motivo = limpo(data?.motivo, 500);
    if (motivo.length < 3) return { ok: false, erro: "Escreva o parecer." };
    await base44.entities.SolicitacaoCorrecao.update(s.id, { motivo_recusa: motivo });
    if (data?.reenviar !== true) return { ok: true, email_enviado: false };
    const envio = await enviarParecer(base44, { ...s, motivo_recusa: motivo });
    return { ok: true, email_enviado: envio.ok, email_erro: envio.erro };
  });