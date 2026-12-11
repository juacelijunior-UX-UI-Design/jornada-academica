import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";
import { apenasDigitos, mascararCpf, normalizarTelefone } from "@/lib/validacao";
import { calcularResumo, descreverRegra, todos, listarTudo } from "@/lib/jornada.server";
import { EMAIL, acessoDe, permitido } from "@/lib/painel-equipe.server";
import { INSTITUICAO_ALUNO, cursoPadrao } from "@/lib/evento";
import {
  PERFIS_APRESENTACAO,
  PERFIS_AVALIACAO,
  PERFIS_EQUIPE,
  PERFIS_GESTAO,
  PERFIS_FICHAS,
  PERFIS_INSCRICAO,
  PERFIS_PARTICIPANTES,
} from "@/lib/perfis";

const lista = (res) => (Array.isArray(res) ? res : (res?.items ?? []));

export const meuAcesso = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    const acesso = await acessoDe(base44, context.user);
    if (PERFIS_EQUIPE.includes(acesso.perfil)) return { ...acesso, tem_inscricao: true };
    // Conta criada sem inscrição (ex.: entrou pelo botão "Entrar"): o site mostra um aviso para se inscrever.
    const email = String(context.user.email || "").trim().toLowerCase();
    const [inscricoes, pedidos] = await Promise.all([
      todos(base44.entities.Participante.filter({ email }, "-created_date", 1)).catch(() => []),
      todos(base44.entities.SolicitacaoCheckin.filter({ email }, "-created_date", 1)).catch(() => []),
    ]);
    return { ...acesso, tem_inscricao: inscricoes.length > 0 || pedidos.length > 0 };
  });

export const resumoPainel = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    const acesso = await acessoDe(base44, context.user);
    // Números do evento: só para administrador, suporte e professor (o monitor não vê a Visão geral).
    if (!permitido(acesso.perfil, PERFIS_GESTAO)) return { ...acesso, numeros: null };
    const ehAdmin = acesso.perfil === "administrador";
    const contar = (entidade, filtro = {}) => base44.entities[entidade].count(filtro).catch(() => 0);
    const [inscritos, participantes, apresentados, presencas, certificados, sessoes, pedidosCheckin, aprovados, negados] =
      await Promise.all([
        contar("Participante"),
        contar("Participante", { tipo: "participante" }),
        contar("Participante", { apresentou: true }),
        contar("Presenca"),
        contar("Certificado"),
        contar("Sessao"),
        ehAdmin ? contar("SolicitacaoCheckin", { status: "pendente" }) : Promise.resolve(0),
        // Avaliação das submissões (trabalhos): aprovados e negados pelos professores.
        contar("Participante", { tipo: { $ne: "participante" }, avaliacao: "aprovado" }),
        contar("Participante", { tipo: { $ne: "participante" }, avaliacao: "negado" }),
      ]);
    const submissoes = Math.max(0, inscritos - participantes);
    const avaliados = Math.min(submissoes, aprovados + negados);
    return {
      ...acesso,
      numeros: {
        inscritos,
        submissoes,
        participantes,
        apresentados,
        presencas,
        certificados,
        sessoes,
        pedidosCheckin,
        avaliados,
        aprovados,
        negados,
      },
    };
  });

// Professores ativos da Equipe (para o envio do vídeo tutorial).
export const listarProfessores = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    const acesso = await acessoDe(base44, context.user);
    if (!permitido(acesso.perfil, PERFIS_GESTAO)) return { ok: false, erro: "Seu perfil não envia comunicados." };
    const [membros, contas] = await Promise.all([
      todos(base44.entities.Equipe.filter({ perfil: "professor" })),
      listarTudo(base44.entities.User),
    ]);
    const comConta = new Set(lista(contas).map((u) => String(u.email || "").trim().toLowerCase()));
    return {
      ok: true,
      professores: membros
        .filter((m) => m.ativo !== false && EMAIL.test(String(m.email || "")))
        .map((m) => ({ id: m.id, nome: m.nome, email: m.email, tem_conta: comConta.has(String(m.email).trim().toLowerCase()) }))
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    };
  });

const escapar = (s) =>
  String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Convite em português (Gmail do evento) para os professores que ainda não criaram conta no site.
// O convite automático da plataforma sai em inglês; este leva direto à tela de criar conta.
export const convidarProfessoresSemConta = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    const acesso = await acessoDe(base44, context.user);
    if (!permitido(acesso.perfil, PERFIS_GESTAO)) return { ok: false, erro: "Seu perfil não envia comunicados." };
    const [membros, contas] = await Promise.all([
      todos(base44.entities.Equipe.filter({ perfil: "professor" })),
      listarTudo(base44.entities.User),
    ]);
    const comConta = new Set(lista(contas).map((u) => String(u.email || "").trim().toLowerCase()));
    const alvos = membros.filter(
      (m) => m.ativo !== false && EMAIL.test(String(m.email || "")) && !comConta.has(String(m.email).trim().toLowerCase()),
    );
    const { enviarPorGmail } = await import("@/lib/gmail.server");
    const cadastro = "https://6jornadaacaduninassau.com/register?returnTo=%2Fpainel%2Finscricoes";
    const resultado = [];
    for (const p of alvos) {
      const primeiro = escapar(String(p.nome || "").trim().split(/\s+/)[0] || "professor(a)");
      const email = escapar(String(p.email).trim());
      const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1a1f36">
  <div style="background:#011c63;border-bottom:4px solid #ffcb0c;padding:18px 22px;border-radius:12px 12px 0 0">
    <p style="margin:0;color:#ffcb0c;font-weight:bold;font-size:13px;letter-spacing:.08em">6ª JORNADA ACADÊMICA · UNINASSAU TERESINA</p>
    <h1 style="margin:6px 0 0;color:#fff;font-size:22px">Crie sua conta de professor(a)</h1>
  </div>
  <div style="border:1px solid #d5dbea;border-top:0;padding:22px;border-radius:0 0 12px 12px">
    <p style="margin:0 0 14px;font-size:16px">Olá, ${primeiro}!</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.55">Você está cadastrado(a) como <strong>avaliador(a) dos trabalhos</strong> da 6ª Jornada Acadêmica. Para entrar na plataforma <strong>sem precisar do Google</strong>, crie uma conta com o e-mail <strong>${email}</strong> e uma senha:</p>
    <ol style="margin:0 0 18px;padding-left:20px;font-size:15px;line-height:1.6">
      <li>Toque em <strong>“Criar minha conta”</strong>.</li>
      <li>Digite o e-mail <strong>${email}</strong> e crie uma <strong>senha</strong> (8 ou mais caracteres).</li>
      <li>Digite o <strong>código de 6 dígitos</strong> que chega neste e-mail e toque em <strong>Verificar</strong>.</li>
      <li>Pronto: você entra direto na aba <strong>Inscrições</strong>, com os trabalhos para avaliar.</li>
    </ol>
    <p style="margin:0 0 20px;text-align:center"><a href="${cadastro}" style="display:inline-block;background:#ffcb0c;color:#011c63;font-weight:bold;text-decoration:none;padding:14px 26px;border-radius:10px;font-size:16px">Criar minha conta</a></p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.55;background:#fff8db;border-left:4px solid #ffcb0c;padding:10px 12px"><strong>Prazo final para avaliar os trabalhos:</strong> 08/12/2026, até as 23:59.</p>
    <p style="margin:0 0 6px;font-size:14px">Se o botão não abrir, copie no navegador: <a href="https://6jornadaacaduninassau.com/register" style="color:#0040ce">6jornadaacaduninassau.com/register</a></p>
    <p style="margin:0 0 18px;font-size:14px">Esqueceu a senha depois? Use “Esqueceu a senha?” na tela de entrada.</p>
    <p style="margin:0;font-size:13px;color:#5b6480">Obrigado pela colaboração! — Organização da 6ª Jornada Acadêmica da UNINASSAU Teresina</p>
    <p style="margin:12px 0 0;font-size:12px;color:#8a93ab">Você recebeu este e-mail porque foi cadastrado(a) como professor(a) avaliador(a) da 6ª Jornada Acadêmica.</p>
  </div>
</div>`;
      let enviado = false;
      try {
        enviado = await enviarPorGmail(base44, {
          para: String(p.email).trim(),
          assunto: "Convite: crie sua conta de professor na 6ª Jornada Acadêmica",
          html,
        });
      } catch {
        enviado = false;
      }
      resultado.push({ nome: p.nome, email: p.email, enviado });
      await new Promise((ok) => setTimeout(ok, 800));
    }
    return { ok: true, resultado, enviados: resultado.filter((r) => r.enviado).length, total: resultado.length };
  });

// Envia por e-mail (Gmail do evento) o link do vídeo tutorial de avaliação para cada professor ativo.
export const enviarVideoProfessores = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const acesso = await acessoDe(base44, context.user);
    if (!permitido(acesso.perfil, PERFIS_GESTAO)) return { ok: false, erro: "Seu perfil não envia comunicados." };
    const url = String(data?.url || "");
    if (!/^https:\/\/\S+$/.test(url)) return { ok: false, erro: "Link do vídeo inválido." };

    const { enviarPorGmail } = await import("@/lib/gmail.server");
    const membros = await todos(base44.entities.Equipe.filter({ perfil: "professor" }));
    const professores = membros.filter((m) => m.ativo !== false && EMAIL.test(String(m.email || "")));
    const painel = "https://6jornadaacaduninassau.com/painel/inscricoes";
    const resultado = [];
    for (const p of professores) {
      const primeiro = escapar(String(p.nome || "").trim().split(/\s+/)[0] || "professor(a)");
      const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1a1f36">
  <div style="background:#011c63;border-bottom:4px solid #ffcb0c;padding:18px 22px;border-radius:12px 12px 0 0">
    <p style="margin:0;color:#ffcb0c;font-weight:bold;font-size:13px;letter-spacing:.08em">6ª JORNADA ACADÊMICA · UNINASSAU TERESINA</p>
    <h1 style="margin:6px 0 0;color:#fff;font-size:22px">Como avaliar os trabalhos na plataforma</h1>
  </div>
  <div style="border:1px solid #d5dbea;border-top:0;padding:22px;border-radius:0 0 12px 12px">
    <p style="margin:0 0 14px;font-size:16px">Olá, ${primeiro}!</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.55">Preparamos um vídeo curto mostrando, passo a passo, como entrar no painel, abrir cada trabalho e <strong>aprovar ou negar</strong> as submissões da 6ª Jornada Acadêmica.</p>
    <p style="margin:0 0 20px;text-align:center"><a href="${escapar(url)}" style="display:inline-block;background:#ffcb0c;color:#011c63;font-weight:bold;text-decoration:none;padding:14px 26px;border-radius:10px;font-size:16px">Assistir ao vídeo tutorial</a></p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.55;background:#fff8db;border-left:4px solid #ffcb0c;padding:10px 12px"><strong>Prazo final para avaliar:</strong> 08/12/2026, até as 23:59.</p>
    <p style="margin:0 0 6px;font-size:15px">Para avaliar, entre com este e-mail (<strong>${escapar(p.email)}</strong>) em:</p>
    <p style="margin:0 0 18px"><a href="${painel}" style="color:#0040ce;font-weight:bold">${painel}</a></p>
    <p style="margin:0;font-size:13px;color:#5b6480">Obrigado pela colaboração! — Organização da 6ª Jornada Acadêmica da UNINASSAU Teresina</p>
  </div>
</div>`;
      let enviado = false;
      try {
        enviado = await enviarPorGmail(base44, {
          para: String(p.email).trim(),
          assunto: "6ª Jornada Acadêmica: vídeo de como avaliar os trabalhos (prazo 08/12)",
          html,
        });
      } catch {
        enviado = false;
      }
      resultado.push({ nome: p.nome, email: p.email, enviado });
      // Pequena pausa entre os envios: rajadas de e-mail idênticos chamam a atenção dos filtros de spam.
      await new Promise((ok) => setTimeout(ok, 800));
    }
    return { ok: true, resultado, enviados: resultado.filter((r) => r.enviado).length, total: resultado.length };
  });

// Andamento da avaliação dos trabalhos (atualizado a cada avaliação): totais e por área (curso).
export const resumoAvaliacao = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    const acesso = await acessoDe(base44, context.user);
    if (!permitido(acesso.perfil, PERFIS_GESTAO)) return { ok: false, erro: "Seu perfil não acessa este resumo." };

    const inscritos = await listarTudo(base44.entities.Participante, "-created_date");
    const trabalhos = inscritos.filter((p) => p.tipo !== "participante");
    const vazio = () => ({ total: 0, aprovados: 0, negados: 0 });
    const totais = vazio();
    const areas = new Map();
    for (const t of trabalhos) {
      const area = t.curso ? cursoPadrao(t.curso) : "Sem curso informado";
      const a = areas.get(area) || vazio();
      a.total += 1;
      totais.total += 1;
      if (t.avaliacao === "aprovado") {
        a.aprovados += 1;
        totais.aprovados += 1;
      } else if (t.avaliacao === "negado") {
        a.negados += 1;
        totais.negados += 1;
      }
      areas.set(area, a);
    }
    const comAguardando = (x) => ({ ...x, avaliados: x.aprovados + x.negados, aguardando: x.total - x.aprovados - x.negados });
    return {
      ok: true,
      atualizado_em: new Date().toISOString(),
      totais: comAguardando(totais),
      por_area: [...areas.entries()]
        .map(([area, x]) => ({ area, ...comAguardando(x) }))
        .sort((a, b) => b.total - a.total || a.area.localeCompare(b.area, "pt-BR")),
    };
  });

// Convida por e-mail quem criou conta no site mas não fez nenhuma inscrição (nem é da equipe),
// com o link direto para a inscrição de participante. Só administrador.
export const convidarSemInscricao = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    const { perfil } = await acessoDe(base44, context.user);
    if (perfil !== "administrador") return { ok: false, erro: "Apenas administradores enviam este convite." };

    const { motivoParticipacaoFechada, obterConfiguracao } = await import("@/lib/jornada.server");
    const fechada = motivoParticipacaoFechada(await obterConfiguracao(base44));
    if (fechada) return { ok: false, erro: fechada };

    const [contas, membros, inscritos, pedidos] = await Promise.all([
      listarTudo(base44.entities.User),
      listarTudo(base44.entities.Equipe, "nome"),
      listarTudo(base44.entities.Participante, "-created_date"),
      listarTudo(base44.entities.SolicitacaoCheckin, "-created_date"),
    ]);
    const chave = (e) => String(e || "").trim().toLowerCase();
    const ocupados = new Set([
      ...membros.map((m) => chave(m.email)),
      ...inscritos.map((i) => chave(i.email)),
      ...pedidos.filter((s) => s.status !== "aprovada").map((s) => chave(s.email)),
    ]);
    const alvos = lista(contas)
      .filter((u) => EMAIL.test(chave(u.email)) && !ocupados.has(chave(u.email)))
      .map((u) => ({ email: chave(u.email), nome: String(u.full_name || "").trim() }));

    const { enviarPorGmail } = await import("@/lib/gmail.server");
    const link = "https://6jornadaacaduninassau.com/inscricao?aba=participante";
    const resultado = [];
    for (const a of alvos) {
      const primeiro = escapar(a.nome.split(/\s+/)[0] || "");
      const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1a1f36">
  <div style="background:#011c63;border-bottom:4px solid #ffcb0c;padding:18px 22px;border-radius:12px 12px 0 0">
    <p style="margin:0;color:#ffcb0c;font-weight:bold;font-size:13px;letter-spacing:.08em">6ª JORNADA ACADÊMICA · UNINASSAU TERESINA</p>
    <h1 style="margin:6px 0 0;color:#fff;font-size:22px">Falta pouco para garantir sua participação</h1>
  </div>
  <div style="border:1px solid #d5dbea;border-top:0;padding:22px;border-radius:0 0 12px 12px">
    <p style="margin:0 0 14px;font-size:16px">Olá${primeiro ? `, ${primeiro}` : ""}!</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.55">Você criou uma conta no site da <strong>6ª Jornada Acadêmica da UNINASSAU Teresina</strong>, mas a sua inscrição ainda não foi concluída.</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.55">A inscrição como <strong>participante (ouvinte)</strong> é rápida: só nome, CPF, telefone e e-mail. Você recebe o QR Code de ingresso na hora e, com a presença registrada no evento, o <strong>certificado de 4 horas</strong>.</p>
    <p style="margin:0 0 20px;text-align:center"><a href="${link}" style="display:inline-block;background:#ffcb0c;color:#011c63;font-weight:bold;text-decoration:none;padding:14px 26px;border-radius:10px;font-size:16px">Fazer minha inscrição</a></p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.55;background:#fff8db;border-left:4px solid #ffcb0c;padding:10px 12px"><strong>Inscrições abertas até 10/12/2026, às 23:59.</strong><br>Evento: 09 e 10 de dezembro de 2026, na UNINASSAU Teresina.</p>
    <p style="margin:0 0 6px;font-size:14px">Se o botão não abrir, copie este endereço no navegador:</p>
    <p style="margin:0 0 18px;font-size:14px"><a href="${link}" style="color:#0040ce">${link}</a></p>
    <p style="margin:0;font-size:13px;color:#5b6480">Leve 1 kg de alimento não perecível para o credenciamento: tudo será doado a uma instituição de trabalho social.<br>Organização da 6ª Jornada Acadêmica da UNINASSAU Teresina</p>
    <p style="margin:12px 0 0;font-size:12px;color:#8a93ab">Você recebeu este e-mail porque criou uma conta no site da 6ª Jornada Acadêmica com este endereço. Se não quiser mais receber avisos, responda com “Descadastrar”.</p>
  </div>
</div>`;
      let enviado = false;
      try {
        enviado = await enviarPorGmail(base44, {
          para: a.email,
          assunto: "6ª Jornada Acadêmica: conclua sua inscrição como participante",
          html,
        });
      } catch {
        enviado = false;
      }
      resultado.push({ nome: a.nome, email: a.email, enviado });
      await new Promise((ok) => setTimeout(ok, 500));
    }
    return { ok: true, resultado, enviados: resultado.filter((r) => r.enviado).length, total: resultado.length };
  });

export const listarUsuarios = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    const { perfil } = await acessoDe(base44, context.user);
    if (perfil !== "administrador") return { ok: false, erro: "Apenas administradores gerenciam usuários." };

    const [contas, membros, inscritos, pedidos] = await Promise.all([
      listarTudo(base44.entities.User),
      listarTudo(base44.entities.Equipe, "nome"),
      listarTudo(base44.entities.Participante, "-created_date"),
      listarTudo(base44.entities.SolicitacaoCheckin, "-created_date"),
    ]);
    // Uma linha por pessoa: conta do site, inscrição no evento e perfil de equipe são juntados pelo e-mail.
    const pessoas = new Map();
    const pessoa = (email, nome) => {
      const chave = String(email || "").trim().toLowerCase();
      if (!chave) return null;
      let p = pessoas.get(chave);
      if (!p) {
        p = { email: chave, nome: "", conta_id: null, role: null, perfil: null, inscricoes: [] };
        pessoas.set(chave, p);
      }
      if (!p.nome && nome) p.nome = String(nome).trim();
      return p;
    };
    const anotar = (p, item) => {
      if (p && !p.inscricoes.some((x) => x.tipo === item.tipo)) p.inscricoes.push(item);
    };
    for (const u of lista(contas)) {
      const p = pessoa(u.email, u.full_name);
      if (!p) continue;
      p.conta_id = u.id;
      p.role = u.role;
    }
    for (const m of membros) {
      const p = pessoa(m.email, m.nome);
      if (!p) continue;
      p.perfil = m.perfil;
      // Quem é da equipe aparece com o nome do cadastro da equipe; o nome da conta fica guardado se for diferente.
      const nomeEquipe = String(m.nome || "").trim();
      if (nomeEquipe && nomeEquipe !== p.nome) {
        if (p.conta_id && p.nome) p.nome_conta = p.nome;
        p.nome = nomeEquipe;
      }
    }
    for (const i of inscritos) {
      anotar(pessoa(i.email, i.nome), {
        tipo: i.tipo === "participante" ? "participante" : i.tipo === "externo" ? "externo" : "aluno",
      });
    }
    for (const s of pedidos) {
      if (s.status !== "aprovada") anotar(pessoa(s.email, s.nome), { tipo: "monitor", status: s.status });
    }
    const totais = {
      contas: lista(contas).length,
      inscricoes: inscritos.length,
      equipe: membros.length,
      pedidos_pendentes: pedidos.filter((s) => s.status === "pendente").length,
    };
    return {
      ok: true,
      totais,
      pode_remover_contas: context.user.role === "admin",
      usuario_atual_id: context.user.id,
      membros: membros.map((m) => ({
        id: m.id,
        nome: m.nome,
        email: m.email,
        perfil: m.perfil,
        ativo: m.ativo !== false,
        valida_monitores: Boolean(m.valida_monitores),
      })),
      pessoas: [...pessoas.values()],
    };
  });

export const salvarMembro = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const { perfil } = await acessoDe(base44, context.user);
    if (perfil !== "administrador") return { ok: false, erro: "Apenas administradores alteram perfis." };

    const nome = String(data?.nome || "").trim().slice(0, 120);
    const email = String(data?.email || "").trim().toLowerCase();
    const novoPerfil = String(data?.perfil || "");
    if (!nome) return { ok: false, erro: "Informe o nome." };
    if (!EMAIL.test(email)) return { ok: false, erro: "E-mail inválido." };
    if (!PERFIS_EQUIPE.includes(novoPerfil)) return { ok: false, erro: "Perfil inválido." };

    const ativo = data?.ativo !== false;
    if (data?.id) {
      await base44.entities.Equipe.update(data.id, { nome, email, perfil: novoPerfil, ativo });
      return { ok: true };
    }

    const existentes = await todos(base44.entities.Equipe.filter({ email }));
    if (existentes.length) {
      await base44.entities.Equipe.update(existentes[0].id, { nome, email, perfil: novoPerfil, ativo: true });
      return { ok: true };
    }
    await base44.entities.Equipe.create({ nome, email, perfil: novoPerfil, ativo: true });
    return { ok: true };
  });

// Convida a pessoa (ela define a própria senha no primeiro acesso) e já define o perfil.
export const convidarUsuario = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const { perfil } = await acessoDe(base44, context.user);
    if (perfil !== "administrador") return { ok: false, erro: "Apenas administradores convidam usuários." };

    const nome = String(data?.nome || "").trim().slice(0, 120);
    const email = String(data?.email || "").trim().toLowerCase();
    const novoPerfil = String(data?.perfil || "");
    if (!EMAIL.test(email)) return { ok: false, erro: "E-mail inválido." };
    if (!PERFIS_EQUIPE.includes(novoPerfil)) return { ok: false, erro: "Perfil inválido." };

    let convite = "enviado";
    try {
      await base44.users.inviteUser(email, "user");
    } catch {
      convite = "existente";
    }

    const existentes = await todos(base44.entities.Equipe.filter({ email }));
    const dados = { nome: nome || email, email, perfil: novoPerfil, ativo: true };
    if (existentes.length) await base44.entities.Equipe.update(existentes[0].id, dados);
    else await base44.entities.Equipe.create(dados);

    return { ok: true, convite };
  });

// Liga ou desliga a permissão extra de validar o serviço dos monitores.
export const alterarValidaMonitores = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const { perfil } = await acessoDe(base44, context.user);
    if (perfil !== "administrador") return { ok: false, erro: "Apenas administradores alteram permissões." };
    if (!data?.id) return { ok: false, erro: "Registro inválido." };
    await base44.entities.Equipe.update(data.id, { valida_monitores: Boolean(data.valor) });
    return { ok: true };
  });

export const removerMembro = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const { perfil } = await acessoDe(base44, context.user);
    if (perfil !== "administrador") return { ok: false, erro: "Apenas administradores removem perfis." };
    if (!data?.id) return { ok: false, erro: "Registro inválido." };
    await base44.entities.Equipe.delete(data.id);
    return { ok: true };
  });

// Alunos e participantes inscritos (professores também consultam).
export const listarInscritos = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    const { perfil } = await acessoDe(base44, context.user);
    if (!permitido(perfil, PERFIS_INSCRICAO)) return { ok: false, erro: "Seu perfil não gerencia inscrições." };

    const { alunos: todosInscritos, configuracao, carga_horaria_total } = await calcularResumo(base44);
    // O professor só vê as submissões (trabalhos); participantes ouvintes ficam com administração e suporte.
    const veParticipantes = permitido(perfil, PERFIS_PARTICIPANTES);
    const alunos = veParticipantes ? todosInscritos : todosInscritos.filter((a) => a.tipo !== "participante");
    return {
      ok: true,
      perfil,
      pode_ver_participantes: veParticipantes,
      pode_editar: veParticipantes,
      pode_avaliar: permitido(perfil, PERFIS_AVALIACAO),
      pode_marcar_apresentacao: permitido(perfil, PERFIS_APRESENTACAO),
      regra: descreverRegra(configuracao),
      carga_horaria_total,
      total: alunos.length,
      inscritos: alunos.map((a) => ({
        id: a.id,
        tipo: a.tipo,
        nome: a.nome,
        email: a.email,
        telefone: a.telefone,
        matricula: a.matricula || "",
        instituicao: a.tipo === "aluno" ? a.instituicao || INSTITUICAO_ALUNO : a.instituicao || "",
        curso: a.curso || "",
        disciplina: a.disciplina || "",
        formato: a.formato,
        titulo: a.titulo || "",
        resumo: a.resumo || "",
        coautores: Array.isArray(a.coautores) ? a.coautores : [],
        cpf: mascararCpf(a.cpf),
        arquivo_nome: a.arquivo_nome || "",
        arquivo_tamanho: a.arquivo_tamanho || 0,
        tem_arquivo: Boolean(a.arquivo_uri),
        criado_em: a.created_date || "",
        presencas: a.presencas,
        horas: a.horas_presentes,
        percentual: a.percentual,
        elegivel: a.elegivel,
        aguardando_ficha: Boolean(a.aguardando_ficha),
        apresentou: a.apresentou === true,
        horas_certificado: a.horas_certificado,
        avaliacao: a.avaliacao === "aprovado" || a.avaliacao === "negado" ? a.avaliacao : "pendente",
        avaliacao_motivo: a.avaliacao_motivo || "",
        avaliado_por: a.avaliado_por || "",
        avaliado_em: a.avaliado_em || "",
      })),
    };
  });

export const atualizarInscrito = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const { perfil } = await acessoDe(base44, context.user);
    if (!permitido(perfil, PERFIS_PARTICIPANTES)) return { ok: false, erro: "Seu perfil não edita inscrições." };
    if (!data?.id) return { ok: false, erro: "Registro inválido." };

    const nome = String(data.nome || "").trim().slice(0, 150);
    const email = String(data.email || "").trim().toLowerCase().slice(0, 150);
    const telefone = normalizarTelefone(data.telefone).slice(0, 11);
    if (nome.split(/\s+/).filter(Boolean).length < 2) return { ok: false, erro: "Informe nome e sobrenome." };
    if (!EMAIL.test(email)) return { ok: false, erro: "E-mail inválido." };
    if (telefone.length < 10) return { ok: false, erro: "Telefone com DDD inválido." };

    // Só altera os campos enviados: o participante (ouvinte) não tem instituição, curso nem título.
    const alteracoes = { nome, email, telefone };
    if ("instituicao" in data) alteracoes.instituicao = String(data.instituicao || "").trim().slice(0, 150);
    if ("curso" in data) alteracoes.curso = cursoPadrao(data.curso).slice(0, 100);
    if ("titulo" in data) alteracoes.titulo = String(data.titulo || "").trim().slice(0, 200);
    await base44.entities.Participante.update(data.id, alteracoes);
    return { ok: true };
  });

// Link temporário (20 minutos) para a banca abrir o arquivo do trabalho, que fica guardado em área privada.
export const linkArquivoTrabalho = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const { perfil } = await acessoDe(base44, context.user);
    if (!permitido(perfil, PERFIS_FICHAS)) return { ok: false, erro: "Seu perfil não acessa os trabalhos." };
    if (!data?.id) return { ok: false, erro: "Registro inválido." };

    let p = null;
    try {
      p = await base44.entities.Participante.get(data.id);
    } catch {
      p = null;
    }
    if (!p?.arquivo_uri) return { ok: false, erro: "Este trabalho não tem arquivo enviado." };

    try {
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({
        file_uri: p.arquivo_uri,
        expires_in: 1200,
      });
      return { ok: true, url: signed_url, nome: p.arquivo_nome || "arquivo-do-trabalho" };
    } catch {
      return { ok: false, erro: "Não foi possível abrir o arquivo agora. Tente novamente." };
    }
  });

// Marca (ou desmarca) que o trabalho foi apresentado. Só quem apresentou recebe o certificado de 20 horas.
export const marcarApresentacao = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const { perfil } = await acessoDe(base44, context.user);
    if (!permitido(perfil, PERFIS_APRESENTACAO)) return { ok: false, erro: "Seu perfil não marca apresentações." };
    if (!data?.id) return { ok: false, erro: "Registro inválido." };

    let p = null;
    try {
      p = await base44.entities.Participante.get(data.id);
    } catch {
      p = null;
    }
    if (!p) return { ok: false, erro: "Inscrição não encontrada." };
    if (p.tipo === "participante") return { ok: false, erro: "Participantes (ouvintes) não apresentam trabalho." };

    const apresentou = data.apresentou === true;
    if (apresentou && p.avaliacao === "negado") {
      return { ok: false, erro: "Este trabalho foi negado na avaliação. Aprove-o antes de marcar a apresentação." };
    }
    await base44.entities.Participante.update(p.id, {
      apresentou,
      apresentou_em: apresentou ? new Date().toISOString() : null,
      apresentou_por: apresentou ? String(context.user?.email || "") : "",
    });
    return { ok: true, apresentou };
  });

// Exclui uma inscrição (participante ou submissão) junto com as presenças e certificados dela.
// Só administrador e suporte. Não tem como desfazer.
export const excluirInscrito = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const { perfil } = await acessoDe(base44, context.user);
    if (!permitido(perfil, PERFIS_PARTICIPANTES)) return { ok: false, erro: "Seu perfil não exclui inscrições." };
    if (!data?.id) return { ok: false, erro: "Registro inválido." };

    let p = null;
    try {
      p = await base44.entities.Participante.get(data.id);
    } catch {
      p = null;
    }
    if (!p) return { ok: false, erro: "Inscrição não encontrada. Ela pode já ter sido excluída." };

    const [presencas, certificados] = await Promise.all([
      todos(base44.entities.Presenca.filter({ participante_id: p.id })),
      todos(base44.entities.Certificado.filter({ participante_id: p.id })),
    ]);
    for (const r of presencas) await base44.entities.Presenca.delete(r.id);
    for (const r of certificados) await base44.entities.Certificado.delete(r.id);
    await base44.entities.Participante.delete(p.id);

    return { ok: true, nome: p.nome, presencas: presencas.length, certificados: certificados.length };
  });

// Aprova, nega ou volta para "aguardando" uma submissão. Feito pelo professor (ou administração/suporte).
export const avaliarSubmissao = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const { perfil } = await acessoDe(base44, context.user);
    if (!permitido(perfil, PERFIS_AVALIACAO)) return { ok: false, erro: "Seu perfil não avalia submissões." };
    if (!data?.id) return { ok: false, erro: "Registro inválido." };
    const decisao = ["aprovado", "negado", "pendente"].includes(data.decisao) ? data.decisao : null;
    if (!decisao) return { ok: false, erro: "Decisão inválida." };

    let p = null;
    try {
      p = await base44.entities.Participante.get(data.id);
    } catch {
      p = null;
    }
    if (!p) return { ok: false, erro: "Inscrição não encontrada." };
    if (p.tipo === "participante") return { ok: false, erro: "Participantes (ouvintes) não têm trabalho para avaliar." };

    const motivo = decisao === "pendente" ? "" : String(data.motivo || "").trim().slice(0, 2000);
    const alteracoes = {
      avaliacao: decisao,
      avaliacao_motivo: motivo,
      avaliado_em: decisao === "pendente" ? null : new Date().toISOString(),
      avaliado_por: decisao === "pendente" ? "" : String(context.user?.email || ""),
    };
    // Trabalho negado não pode continuar marcado como apresentado.
    if (decisao === "negado" && p.apresentou) {
      alteracoes.apresentou = false;
      alteracoes.apresentou_em = null;
      alteracoes.apresentou_por = "";
    }
    await base44.entities.Participante.update(p.id, alteracoes);
    return { ok: true, avaliacao: decisao, desmarcou_apresentacao: Boolean(alteracoes.apresentou === false) };
  });

// Usado pelo painel para conferir o CPF digitado (a lista traz o CPF mascarado).
export const idsPorCpf = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const { perfil } = await acessoDe(base44, context.user);
    if (!permitido(perfil, PERFIS_INSCRICAO)) return [];
    const cpf = apenasDigitos(data?.cpf);
    if (cpf.length < 3) return [];
    const encontrados = await todos(
      base44.entities.Participante.filter(cpf.length === 11 ? { cpf } : { cpf: { $regex: cpf } })
    );
    return encontrados.map((p) => p.id);
  });
// Remove de uma vez as contas do site sem inscrição, sem perfil de equipe e sem pedido de monitor em aberto
// (o mesmo grupo "Sem inscrição" do painel). Administradores do app e a própria conta ficam de fora.
export const removerContasSemInscricao = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    if (context.user.role !== "admin") return { ok: false, erro: "Apenas administradores do aplicativo removem contas." };
    const base44 = context.getBase44().asServiceRole;
    const [contas, membros, inscritos, pedidos] = await Promise.all([
      listarTudo(base44.entities.User),
      listarTudo(base44.entities.Equipe, "nome"),
      listarTudo(base44.entities.Participante, "-created_date"),
      listarTudo(base44.entities.SolicitacaoCheckin, "-created_date"),
    ]);
    const chave = (e) => String(e || "").trim().toLowerCase();
    const ocupados = new Set([
      ...membros.map((m) => chave(m.email)),
      ...inscritos.map((i) => chave(i.email)),
      ...pedidos.filter((s) => s.status !== "aprovada").map((s) => chave(s.email)),
    ]);
    const alvos = lista(contas).filter(
      (u) => chave(u.email) && !ocupados.has(chave(u.email)) && u.role !== "admin" && u.id !== context.user.id
    );
    let removidas = 0;
    const falhas = [];
    for (const u of alvos) {
      try {
        await base44.entities.User.delete(u.id);
        removidas += 1;
      } catch (e) {
        falhas.push({ email: chave(u.email), erro: e?.status === 403 ? "conta protegida" : "erro ao remover" });
      }
    }
    return { ok: true, total: alvos.length, removidas, falhas };
  });
