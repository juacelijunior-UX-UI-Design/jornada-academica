import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";
import { todos, listarTudo, calcularResumo } from "@/lib/jornada.server";
import { acessoDe } from "@/lib/painel-equipe.server";
import { cursoPadrao } from "@/lib/evento";
import { apresentacaoDe, DIAS_CRONOGRAMA } from "@/lib/cronograma";
import { temPainel } from "@/lib/perfis";

const minusculo = (v) => String(v || "").trim().toLowerCase();
// Online = sinal recebido nos últimos 2 minutos (o painel envia um a cada ~30 s com a aba aberta).
const ONLINE_MS = 2 * 60 * 1000;

// Dia (AAAA-MM-DD) no horário de Brasília.
const diaBr = (iso) =>
  iso ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(iso)) : "";
// Minutos desde 00:00 no horário de Brasília.
const minutosBr = (iso) => {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(new Date(iso))
    .split(":")
    .map(Number);
  return h * 60 + m;
};
const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const FAIXA_MIN = 15;
const METODOS = ["qr", "cpf", "checkin", "chamada"];

// Presenças: quem veio, por dia, por horário de chegada, por atividade, por tipo de registro e por monitor.
function resumoPresencas({ presencas, inscritos, sessoes, equipeToda, hoje, agora, comFichaIds = new Set() }) {
  const porId = new Map(inscritos.map((p) => [p.id, p]));
  const nomeEquipe = new Map(equipeToda.map((m) => [minusculo(m.email), m.nome]));
  const unicos = new Set();
  const ouvintes = new Set();
  const apresentadores = new Set();
  const metodos = Object.fromEntries([...METODOS, ""].map((m) => [m, 0]));
  const porDia = new Map();
  const porSessao = new Map();
  const porMonitor = new Map();
  let ultima = null;

  for (const r of presencas) {
    const p = porId.get(r.participante_id);
    unicos.add(r.participante_id);
    if (p?.tipo === "participante") ouvintes.add(r.participante_id);
    else if (p) apresentadores.add(r.participante_id);
    metodos[METODOS.includes(r.metodo) ? r.metodo : ""] += 1;
    if (!ultima || r.created_date > ultima) ultima = r.created_date;

    const d = diaBr(r.created_date);
    const dia = porDia.get(d) || { dia: d, pessoas: new Set(), minutos: [] };
    dia.pessoas.add(r.participante_id);
    dia.minutos.push(minutosBr(r.created_date));
    porDia.set(d, dia);

    const s = porSessao.get(r.sessao_id) || new Set();
    s.add(r.participante_id);
    porSessao.set(r.sessao_id, s);

    const email = minusculo(r.registrado_por_email);
    const chave = email || minusculo(r.registrado_por) || "?";
    const mon = porMonitor.get(chave) || { nome: nomeEquipe.get(email) || r.registrado_por || "Sem identificação", total: 0, hoje: 0, ultima: null };
    mon.total += 1;
    if (d === hoje) mon.hoje += 1;
    if (!mon.ultima || r.created_date > mon.ultima) mon.ultima = r.created_date;
    porMonitor.set(chave, mon);
  }

  // Dias do evento (e qualquer outro dia com registro, como testes), com chegadas em faixas de 15 min.
  const diasEvento = DIAS_CRONOGRAMA.map((x) => x.dia);
  const diasComDado = [...porDia.keys()].filter((d) => diasEvento.includes(d));
  const dias = [...new Set([...diasEvento, ...diasComDado])].sort().map((d) => {
    const info = porDia.get(d);
    const minutos = info?.minutos || [];
    const contagem = new Map();
    for (const m of minutos) {
      const f = Math.floor(m / FAIXA_MIN) * FAIXA_MIN;
      contagem.set(f, (contagem.get(f) || 0) + 1);
    }
    const faixas = [];
    if (minutos.length) {
      const ini = Math.min(...contagem.keys());
      const fim = Math.max(...contagem.keys());
      for (let f = ini; f <= fim; f += FAIXA_MIN) faixas.push({ faixa: hhmm(f), ate: hhmm(f + FAIXA_MIN), presencas: contagem.get(f) || 0 });
    }
    // Apresentadores com trabalho marcado para o dia (cronograma) que já têm presença no dia.
    const doDia = inscritos.filter((p) => p.tipo !== "participante" && p.avaliacao !== "negado" && apresentacaoDe(p.id)?.dia === d);
    const presentesDoDia = doDia.filter((p) => info?.pessoas.has(p.id)).length;
    // Trabalhos do dia (cronograma) que já têm ficha de avaliação concluída.
    const avaliadosDoDia = doDia.filter((p) => comFichaIds.has(p.id)).length;
    const rotulo = DIAS_CRONOGRAMA.find((x) => x.dia === d);
    return {
      dia: d,
      curto: rotulo?.curto || d,
      longo: rotulo?.longo || d,
      pessoas: info?.pessoas.size || 0,
      registros: minutos.length,
      apresentadores_previstos: doDia.length,
      apresentadores_presentes: presentesDoDia,
      trabalhos_avaliados: avaliadosDoDia,
      faixas,
    };
  });

  const atividades = sessoes
    .map((s) => ({ id: s.id, titulo: s.titulo, data: s.data, pessoas: porSessao.get(s.id)?.size || 0 }))
    .sort((a, b) => (a.data || "").localeCompare(b.data || "") || a.titulo.localeCompare(b.titulo, "pt-BR"));

  const monitores = [...porMonitor.values()]
    .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, "pt-BR"))
    .slice(0, 12);

  return {
    total_registros: presencas.length,
    pessoas: unicos.size,
    ouvintes: ouvintes.size,
    apresentadores: apresentadores.size,
    inscritos: inscritos.length,
    ultima,
    ultima_ha_min: ultima ? Math.round((agora - new Date(ultima).getTime()) / 60000) : null,
    metodos,
    dias,
    atividades,
    monitores,
  };
}

// Sinal de presença: quem é da equipe e está com o painel aberto. Grava no máximo a cada 20 s.
export const sinalPresenca = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const email = minusculo(context.user?.email);
    if (!email) return { ok: false };
    const membros = await todos(base44.entities.Equipe.filter({ email }));
    const m = membros.find((x) => x.ativo !== false);
    // Só quem ainda tem acesso ao painel (administração e suporte) registra presença no painel.
    if (!m || !temPainel(m.perfil)) return { ok: false };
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

    const [inscritos, equipeToda, presencas, sessoes, fichas] = await Promise.all([
      listarTudo(base44.entities.Participante, "-created_date"),
      listarTudo(base44.entities.Equipe),
      listarTudo(base44.entities.Presenca, "created_date"),
      listarTudo(base44.entities.Sessao, "data"),
      listarTudo(base44.entities.FichaAvaliacao, "-updated_date").catch(() => []),
    ]);
    const [resumo, certificados] = await Promise.all([
      calcularResumo(base44).catch(() => ({ alunos: [] })),
      listarTudo(base44.entities.Certificado).catch(() => []),
    ]);
    const equipe = equipeToda.filter((m) => m.perfil === "professor");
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

    const avaliados = trabalhos.filter((t) => t.avaliacao === "aprovado" || t.avaliacao === "negado").length;
    // Fichas de avaliação: trabalhos (não negados) com pelo menos uma ficha concluída, mesma conta da aba Fichas.
    const comFichaIds = new Set(fichas.filter((f) => f.completa).map((f) => f.participante_id));

    // Fichas de avaliação feitas por professor (uma por trabalho e avaliador; repetidas contam uma vez).
    const nomeEquipe = new Map(equipeToda.map((m) => [minusculo(m.email), String(m.nome || "").trim()]));
    const porProf = new Map();
    const vistas = new Set();
    for (const f of fichas) {
      const email = minusculo(f.avaliador_email);
      if (!email) continue;
      const chave = `${f.participante_id}|${email}`;
      if (vistas.has(chave)) continue;
      vistas.add(chave);
      const r = porProf.get(email) || {
        email,
        nome: nomeEquipe.get(email) || f.avaliador_nome || email,
        externo: email.startsWith("externo:"),
        concluidas: 0,
        andamento: 0,
        hoje: 0,
        ultima: null,
        dias: {},
      };
      const quando = f.updated_date || f.created_date;
      if (f.completa) {
        r.concluidas += 1;
        if (diaBr(quando) === hoje) r.hoje += 1;
        const d = diaBr(quando);
        r.dias[d] = (r.dias[d] || 0) + 1;
      } else r.andamento += 1;
      if (quando && (!r.ultima || quando > r.ultima)) r.ultima = quando;
      porProf.set(email, r);
    }
    const fichasProfessores = [...porProf.values()]
      .map(({ email, ...r }) => r)
      .sort((a, b) => b.concluidas - a.concluidas || a.nome.localeCompare(b.nome, "pt-BR"));
    const paraFicha = trabalhos.filter((t) => t.avaliacao !== "negado");
    const comFicha = paraFicha.filter((t) => comFichaIds.has(t.id)).length;
    // Mesma conta por dia de apresentação (cronograma); quem não está no cronograma vai para "fora".
    const fichasDia = new Map(DIAS_CRONOGRAMA.map((d) => [d.dia, { dia: d.dia, rotulo: d.longo, curto: d.curto, com: 0, total: 0 }]));
    for (const t of paraFicha) {
      const dia = apresentacaoDe(t.id)?.dia;
      const chave = fichasDia.has(dia) ? dia : "fora";
      if (!fichasDia.has(chave)) fichasDia.set(chave, { dia: "fora", rotulo: "Fora do cronograma", curto: "Fora do cronograma", com: 0, total: 0 });
      const d = fichasDia.get(chave);
      d.total += 1;
      if (comFichaIds.has(t.id)) d.com += 1;
    }
    // ---- certificados: total do evento (quem tem direito), emitidos (código gerado) e baixados (PDF) ----
    const certPorPessoa = new Map();
    for (const c of certificados) {
      if (!c.codigo) continue;
      const chave = c.tipo === "organizacao" ? `o:${c.equipe_id || c.participante_id}` : `e:${c.participante_id}`;
      const atual = certPorPessoa.get(chave);
      if (!atual || (c.baixado_em && !atual.baixado_em)) certPorPessoa.set(chave, c);
    }
    const grupoCert = (rotulo, chaves) => {
      let emitidos = 0;
      let baixados = 0;
      let downloads = 0;
      let hoje_baixados = 0;
      for (const k of chaves) {
        const c = certPorPessoa.get(k);
        if (!c) continue;
        emitidos += 1;
        if (c.baixado_em) {
          baixados += 1;
          downloads += Number(c.downloads || 1);
          if (diaBr(c.baixado_em) === hoje) hoje_baixados += 1;
        }
      }
      return { rotulo, total: chaves.length, emitidos, baixados, downloads, hoje_baixados };
    };
    const aptos = (resumo.alunos || []).filter((a) => a.elegivel);
    const gruposCert = [
      grupoCert("Apresentadores (20 h)", aptos.filter((a) => a.tipo !== "participante").map((a) => `e:${a.id}`)),
      grupoCert("Participantes (4 h)", aptos.filter((a) => a.tipo === "participante").map((a) => `e:${a.id}`)),
      grupoCert(
        "Monitores (30 h)",
        equipeToda.filter((m) => m.perfil === "monitor" && m.servico === "aprovado").map((m) => `o:${m.id}`),
      ),
    ];
    const somaCert = (campo) => gruposCert.reduce((s, g) => s + g[campo], 0);
    const certificadosResumo = {
      total: somaCert("total"),
      emitidos: somaCert("emitidos"),
      baixados: somaCert("baixados"),
      downloads: somaCert("downloads"),
      hoje_baixados: somaCert("hoje_baixados"),
      grupos: gruposCert,
    };

    return {
      ok: true,
      certificados: certificadosResumo,
      atualizado_em: new Date(agora).toISOString(),
      hoje,
      totais: {
        submissoes,
        participantes,
        inscritos: submissoes + participantes,
        hoje: (dias.get(hoje)?.submissoes || 0) + (dias.get(hoje)?.participantes || 0),
        avaliados,
        fichas_com: comFicha,
        fichas_total: paraFicha.length,
        fichas_por_dia: [...fichasDia.values()].filter((d) => d.total),
        online: professores.filter((p) => p.online).length,
      },
      por_dia: porDia,
      fichas_professores: fichasProfessores,
      presencas: resumoPresencas({ presencas, inscritos, sessoes, equipeToda, hoje, agora, comFichaIds }),
      areas: [...areas.values()].sort((a, b) => b.total - a.total || a.area.localeCompare(b.area, "pt-BR")),
      professores,
    };
  });
