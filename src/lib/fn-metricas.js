import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";
import { todos } from "@/lib/jornada.server";
import { acessoDe } from "@/lib/painel-equipe.server";
import { cursoPadrao } from "@/lib/evento";

const minusculo = (v) => String(v || "").trim().toLowerCase();
// Online = sinal recebido nos últimos 2 minutos (o painel envia um a cada ~30 s com a aba aberta).
const ONLINE_MS = 2 * 60 * 1000;

// Dia (AAAA-MM-DD) no horário de Brasília.
const diaBr = (iso) =>
  iso ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso)) : "";

// Sinal de presença: quem é da equipe e está com o painel aberto. Grava no máximo a cada 20 s.
export const sinalPresenca = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const email = minusculo(context.user?.email);
    if (!email) return { ok: false };
    const membros = await todos(base44.entities.Equipe.filter({ email }));
    const m = membros.find((x) => x.ativo !== false);
    if (!m) return { ok: false };
    const agora = Date.now();
    const secao = String(data?.secao || "").slice(0, 40);
    if (m.visto_em && agora - new Date(m.visto_em).getTime() < 20000 && m.visto_onde === secao) return { ok: true };
    await base44.entities.Equipe.update(m.id, { visto_em: new Date(agora).toISOString(), visto_onde: secao });
    return { ok: true };
  });

// Métricas do painel (administrador): inscrições por dia, áreas e professores em tempo real.
export const metricasPainel = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    const { perfil } = await acessoDe(base44, context.user);
    if (perfil !== "administrador") return { ok: false, erro: "Apenas administradores veem as métricas." };

    const [inscritos, equipe, monitoresEquipe, presencas] = await Promise.all([
      todos(base44.entities.Participante.list("-created_date")),
      todos(base44.entities.Equipe.filter({ perfil: "professor" })),
      todos(base44.entities.Equipe.filter({ perfil: "monitor" })),
      todos(base44.entities.Presenca.list("-created_date")),
    ]);
    const agora = Date.now();
    const hoje = diaBr(new Date(agora).toISOString());

    // ---- inscrições por dia (submissão x participante) ----
    const dias = new Map();
    let submissoes = 0;
    let participantes = 0;
    for (const p of inscritos) {
      const d = diaBr(p.created_date);
      if (!d) continue;
      const linha = dias.get(d) || { dia: d, submissoes: 0, participantes: 0 };
      if (p.tipo === "participante") {
        linha.participantes += 1;
        participantes += 1;
      } else {
        linha.submissoes += 1;
        submissoes += 1;
      }
      dias.set(d, linha);
    }
    // Preenche os dias sem inscrição para o gráfico não pular datas.
    const ordenados = [...dias.keys()].sort();
    const porDia = [];
    if (ordenados.length) {
      const fim = ordenados[ordenados.length - 1] > hoje ? ordenados[ordenados.length - 1] : hoje;
      for (let d = new Date(`${ordenados[0]}T12:00:00Z`); diaBr(d.toISOString()) <= fim; d = new Date(d.getTime() + 86400000)) {
        const k = diaBr(d.toISOString());
        porDia.push(dias.get(k) || { dia: k, submissoes: 0, participantes: 0 });
      }
    }

    // ---- áreas (cursos) das submissões, com a situação da avaliação ----
    const areas = new Map();
    const trabalhos = inscritos.filter((p) => p.tipo !== "participante");
    for (const t of trabalhos) {
      const area = t.curso ? cursoPadrao(t.curso) : "Sem curso informado";
      const a = areas.get(area) || { area, total: 0, aprovados: 0, negados: 0, aguardando: 0 };
      a.total += 1;
      if (t.avaliacao === "aprovado") a.aprovados += 1;
      else if (t.avaliacao === "negado") a.negados += 1;
      else a.aguardando += 1;
      areas.set(area, a);
    }

    // ---- professores: online agora e avaliações feitas ----
    const avaliacoes = new Map();
    for (const t of trabalhos) {
      if (t.avaliacao !== "aprovado" && t.avaliacao !== "negado") continue;
      const e = minusculo(t.avaliado_por);
      if (!e) continue;
      const r = avaliacoes.get(e) || { total: 0, hoje: 0, aprovados: 0, negados: 0, ultima: null, areas: new Set() };
      r.total += 1;
      if (t.avaliacao === "aprovado") r.aprovados += 1;
      else r.negados += 1;
      if (diaBr(t.avaliado_em) === hoje) r.hoje += 1;
      if (t.avaliado_em && (!r.ultima || t.avaliado_em > r.ultima)) r.ultima = t.avaliado_em;
      if (t.curso) r.areas.add(cursoPadrao(t.curso));
      avaliacoes.set(e, r);
    }
    const professores = equipe
      .filter((m) => m.ativo !== false)
      .map((m) => {
        const r = avaliacoes.get(minusculo(m.email)) || { total: 0, hoje: 0, aprovados: 0, negados: 0, ultima: null, areas: new Set() };
        const visto = m.visto_em ? new Date(m.visto_em).getTime() : 0;
        return {
          id: m.id,
          nome: m.nome,
          email: m.email,
          online: Boolean(visto && agora - visto < ONLINE_MS),
          visto_em: m.visto_em || null,
          visto_onde: m.visto_onde || "",
          avaliacoes: r.total,
          avaliacoes_hoje: r.hoje,
          aprovados: r.aprovados,
          negados: r.negados,
          ultima_avaliacao: r.ultima,
          areas: [...r.areas].sort((a, b) => a.localeCompare(b, "pt-BR")),
        };
      })
      .sort((a, b) => Number(b.online) - Number(a.online) || b.avaliacoes - a.avaliacoes || a.nome.localeCompare(b.nome, "pt-BR"));

    // ---- monitores: online agora e presenças (check-ins) registradas por cada um ----
    const registros = new Map();
    let presencasHoje = 0;
    for (const pr of presencas) {
      const ehHoje = diaBr(pr.created_date) === hoje;
      if (ehHoje) presencasHoje += 1;
      const e = minusculo(pr.registrado_por_email);
      if (!e) continue;
      const r = registros.get(e) || { total: 0, hoje: 0, ultima: null };
      r.total += 1;
      if (ehHoje) r.hoje += 1;
      if (pr.created_date && (!r.ultima || pr.created_date > r.ultima)) r.ultima = pr.created_date;
      registros.set(e, r);
    }
    const monitores = monitoresEquipe
      .filter((m) => m.ativo !== false)
      .map((m) => {
        const r = registros.get(minusculo(m.email)) || { total: 0, hoje: 0, ultima: null };
        const visto = m.visto_em ? new Date(m.visto_em).getTime() : 0;
        return {
          id: m.id,
          nome: m.nome,
          email: m.email,
          online: Boolean(visto && agora - visto < ONLINE_MS),
          visto_em: m.visto_em || null,
          visto_onde: m.visto_onde || "",
          presencas: r.total,
          presencas_hoje: r.hoje,
          ultima_presenca: r.ultima,
        };
      })
      .sort(
        (a, b) =>
          Number(b.online) - Number(a.online) ||
          b.presencas_hoje - a.presencas_hoje ||
          b.presencas - a.presencas ||
          a.nome.localeCompare(b.nome, "pt-BR"),
      );

    const avaliados = trabalhos.filter((t) => t.avaliacao === "aprovado" || t.avaliacao === "negado").length;
    return {
      ok: true,
      atualizado_em: new Date(agora).toISOString(),
      hoje,
      totais: {
        submissoes,
        participantes,
        inscritos: submissoes + participantes,
        hoje: (dias.get(hoje)?.submissoes || 0) + (dias.get(hoje)?.participantes || 0),
        avaliados,
        online: professores.filter((p) => p.online).length,
        presencas: presencas.length,
        presencas_hoje: presencasHoje,
        monitores: monitores.length,
        monitores_online: monitores.filter((m) => m.online).length,
        monitores_ativos_hoje: monitores.filter((m) => m.presencas_hoje > 0).length,
      },
      monitores,
      por_dia: porDia,
      areas: [...areas.values()].sort((a, b) => b.total - a.total || a.area.localeCompare(b.area, "pt-BR")),
      professores,
    };
  });
