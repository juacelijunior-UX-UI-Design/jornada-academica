import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";
import { mascararCpf } from "@/lib/validacao";
import { todos, listarTudo } from "@/lib/jornada.server";
import { acessoDe, permitido } from "@/lib/painel-equipe.server";
import { PERFIS_AVALIADORES, PERFIS_FICHAS, PERFIS_GESTAO } from "@/lib/perfis";
import { DIAS_FICHAS, DIAS_FICHAS_TEXTO, FORMATOS, INSTITUICAO_ALUNO, cursoPadrao, fichasAbertasHoje } from "@/lib/evento";
import { apresentacaoDe, DIAS_CRONOGRAMA } from "@/lib/cronograma";
import { CRITERIOS_FICHA, chaveExterno, normalizarNota, notasCompletas, somaNotas } from "@/lib/ficha";

// Fichas de avaliação: uma ficha por avaliador e trabalho, com nota de 0 a 10 em cada critério.
// O total é somado no servidor. Administração e suporte podem lançar a ficha em nome de qualquer
// avaliador (ex.: fichas preenchidas em papel), escolhendo-o na lista; o professor lança a sua.
// A "chave" do avaliador é o e-mail; avaliador sem conta (banca externa) usa "externo:<nome>".

// As fichas mostram só o dia e o local da apresentação (sem horário).
const semHorario = (ap) => (ap ? { dia: ap.dia, local: ap.local } : null);
const minusculo = (v) => String(v || "").trim().toLowerCase();
const ehSubmissao = (p) => p && p.tipo !== "participante";
const situacao = (a) => (a === "aprovado" || a === "negado" ? a : "pendente");
const media = (lista) => (lista.length ? Math.round((lista.reduce((s, n) => s + n, 0) / lista.length) * 100) / 100 : null);

// Vale uma ficha por avaliador e trabalho. Se houver repetidas (dois salvamentos no mesmo instante),
// fica a melhor: a completa, depois a alterada por último; empate pelo menor id (igual em todo pedido).
const chaveFicha = (f) => `${f.participante_id}|${minusculo(f.avaliador_email)}`;
function melhorFicha(a, b) {
  if (Boolean(a.completa) !== Boolean(b.completa)) return a.completa ? a : b;
  const ta = a.updated_date || a.created_date || "";
  const tb = b.updated_date || b.created_date || "";
  if (ta !== tb) return ta > tb ? a : b;
  return a.id < b.id ? a : b;
}
function fichasUnicas(fichas) {
  const m = new Map();
  for (const f of fichas) {
    const k = chaveFicha(f);
    m.set(k, m.has(k) ? melhorFicha(m.get(k), f) : f);
  }
  const ficam = new Set([...m.values()]);
  return fichas.filter((f) => ficam.has(f));
}
// Quem aparece na lista de avaliadores das fichas: apenas professores. Suporte e administração
// ficam de fora (eles lançam a ficha em nome de um professor).

async function acesso(base44, user) {
  const a = await acessoDe(base44, user);
  const gestao = permitido(a.perfil, PERFIS_GESTAO);
  // "ver_notas": só consulta o ranking e as notas de cada trabalho (sem editar e sem dados pessoais).
  return { ...a, pode: permitido(a.perfil, PERFIS_FICHAS), gestao, verNotas: gestao || (a.permissoes || []).includes("ver_notas") };
}

// Professores e avaliadores só abrem as fichas nos dias do evento; administração e suporte, sempre.
const FECHADO = {
  ok: false,
  fechado: true,
  dias: DIAS_FICHAS,
  erro: `As fichas de avaliação abrem somente nos dias do evento: ${DIAS_FICHAS_TEXTO}.`,
};
const bloqueado = (a) => !a.gestao && !fichasAbertasHoje();

// Avaliadores que aparecem no seletor: professores e administração, quem já tem ficha lançada
// (inclusive externos) e o próprio usuário. A equipe de suporte não entra na lista.
async function avaliadoresDisponiveis(base44, user, fichas) {
  const equipe = await listarTudo(base44.entities.Equipe);
  const mapa = new Map();
  // Só professores avaliam: administração, suporte e monitores não entram na lista.
  const foraDaLista = new Set(
    equipe.filter((m) => !PERFIS_AVALIADORES.includes(m.perfil)).map((m) => minusculo(m.email)),
  );
  const add = (chave, nome, perfil) => {
    if (!chave || foraDaLista.has(chave)) return;
    const atual = mapa.get(chave);
    if (!atual || (!atual.nome && nome)) mapa.set(chave, { chave, nome: nome || chave, perfil: perfil || atual?.perfil || "" });
  };
  for (const m of equipe) {
    if (m.ativo === false || !PERFIS_AVALIADORES.includes(m.perfil)) continue;
    add(minusculo(m.email), m.nome, m.perfil);
  }
  for (const f of fichas) add(minusculo(f.avaliador_email), f.avaliador_nome, f.avaliador_email?.startsWith("externo:") ? "externo" : "");
  add(minusculo(user.email), user.full_name || "", "");
  return [...mapa.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

// Resolve qual avaliador está sendo usado: o próprio usuário, ou (administração/suporte) o escolhido.
function avaliadorAlvo(a, user, data, lista = []) {
  const eu = { chave: minusculo(user.email), nome: a.nome || user.full_name || user.email, perfil: a.perfil };
  if (!a.gestao) return eu;
  const pedido = minusculo(data?.avaliador);
  // Administração e suporte não são avaliadores: sem escolha, nenhum avaliador fica selecionado.
  if (!pedido) return null;
  const conhecido = lista.find((x) => x.chave === pedido);
  if (conhecido) return { chave: conhecido.chave, nome: conhecido.nome };
  if (pedido.startsWith("externo:")) {
    const nome = String(data?.avaliador_nome || "").trim().replace(/\s+/g, " ").slice(0, 120);
    return nome ? { chave: chaveExterno(nome), nome } : eu;
  }
  return { chave: pedido, nome: String(data?.avaliador_nome || pedido).slice(0, 120) };
}

const notasDe = (f) => CRITERIOS_FICHA.map((_, k) => (typeof f?.notas?.[k] === "number" ? f.notas[k] : null));

// Lista de trabalhos com a situação da ficha do avaliador em uso.
export const listarFichas = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator((d) => ({
    avaliador: String(d?.avaliador || "").slice(0, 160),
    avaliador_nome: String(d?.avaliador_nome || "").slice(0, 120),
  }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const a = await acesso(base44, context.user);
    if (!a.pode) return { ok: false, erro: "Seu perfil não avalia trabalhos." };
    if (bloqueado(a)) return FECHADO;

    const [inscritos, fichas] = await Promise.all([
      listarTudo(base44.entities.Participante, "-created_date"),
      listarTudo(base44.entities.FichaAvaliacao, "-updated_date").then(fichasUnicas),
    ]);
    const avaliadores = a.gestao ? await avaliadoresDisponiveis(base44, context.user, fichas) : [];
    const alvo = avaliadorAlvo(a, context.user, data, avaliadores);

    const porTrabalho = new Map();
    for (const f of fichas) {
      const l = porTrabalho.get(f.participante_id) || [];
      l.push(f);
      porTrabalho.set(f.participante_id, l);
    }
    // Trabalhos recusados (negados) não entram na lista de fichas.
    const trabalhos = inscritos.filter((p) => ehSubmissao(p) && situacao(p.avaliacao) !== "negado").map((p) => {
      const fs = porTrabalho.get(p.id) || [];
      const minha = alvo ? fs.find((f) => minusculo(f.avaliador_email) === alvo.chave) : null;
      const completas = fs.filter((f) => f.completa);
      return {
        id: p.id,
        titulo: p.titulo || "",
        nome: p.nome || "",
        curso: cursoPadrao(p.curso || ""),
        disciplina: p.disciplina || "",
        formato: p.formato,
        apresentacao: semHorario(apresentacaoDe(p.id)),
        avaliacao: situacao(p.avaliacao),
        minha: minha ? { total: minha.total ?? somaNotas(minha.notas), completa: Boolean(minha.completa) } : null,
        fichas: a.gestao ? completas.length : undefined,
        media: a.gestao ? media(completas.map((f) => f.total ?? 0)) : undefined,
      };
    });
    return { ok: true, gestao: a.gestao, avaliador: alvo, avaliadores, trabalhos };
  });

// Uma ficha: dados do trabalho + a ficha do avaliador em uso (+ as dos demais, para administração e suporte).
export const obterFicha = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator((d) => ({
    id: String(d?.id || "").slice(0, 100),
    avaliador: String(d?.avaliador || "").slice(0, 160),
    avaliador_nome: String(d?.avaliador_nome || "").slice(0, 120),
  }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const a = await acesso(base44, context.user);
    if (!a.pode) return { ok: false, erro: "Seu perfil não avalia trabalhos." };
    if (bloqueado(a)) return FECHADO;
    let p = null;
    try {
      p = await base44.entities.Participante.get(data.id);
    } catch {
      p = null;
    }
    if (!ehSubmissao(p)) return { ok: false, erro: "Trabalho não encontrado." };
    if (situacao(p.avaliacao) === "negado") return { ok: false, erro: "Este trabalho foi recusado e não recebe ficha de avaliação." };
    const fichas = fichasUnicas(await todos(base44.entities.FichaAvaliacao.filter({ participante_id: p.id })));
    const avaliadores = a.gestao ? await avaliadoresDisponiveis(base44, context.user, fichas) : [];
    const alvo = avaliadorAlvo(a, context.user, data, avaliadores);
    const minha = alvo ? fichas.find((f) => minusculo(f.avaliador_email) === alvo.chave) || null : null;
    return {
      ok: true,
      gestao: a.gestao,
      avaliador: alvo,
      trabalho: {
        id: p.id,
        tipo: p.tipo,
        nome: p.nome,
        // Quem só consulta as notas não recebe contato, CPF, matrícula nem o arquivo.
        email: a.gestao ? p.email : "",
        telefone: a.gestao ? p.telefone : "",
        matricula: a.gestao ? p.matricula || "" : "",
        instituicao: p.tipo === "aluno" ? p.instituicao || INSTITUICAO_ALUNO : p.instituicao || "",
        curso: cursoPadrao(p.curso || ""),
        disciplina: p.disciplina || "",
        formato: p.formato,
        apresentacao: semHorario(apresentacaoDe(p.id)),
        titulo: p.titulo || "",
        resumo: p.resumo || "",
        coautores: Array.isArray(p.coautores) ? p.coautores : [],
        cpf: a.gestao ? mascararCpf(p.cpf) : "",
        arquivo_nome: a.gestao ? p.arquivo_nome || "" : "",
        arquivo_tamanho: a.gestao ? p.arquivo_tamanho || 0 : 0,
        tem_arquivo: a.gestao && Boolean(p.arquivo_uri),
        criado_em: p.created_date || "",
        avaliacao: situacao(p.avaliacao),
      },
      minha: {
        notas: notasDe(minha),
        observacoes: minha?.observacoes || "",
        atualizado_em: minha ? minha.updated_date || minha.created_date : null,
      },
      outras: a.gestao
        ? fichas
            .filter((f) => f !== minha)
            .map((f) => ({
              id: f.id,
              avaliador: f.avaliador_nome || f.avaliador_email,
              total: f.total ?? somaNotas(f.notas),
              completa: Boolean(f.completa),
              notas: notasDe(f),
            }))
        : [],
    };
  });

// Salva (cria ou atualiza) a ficha do avaliador em uso.
export const salvarFicha = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const a = await acesso(base44, context.user);
    if (!a.pode) return { ok: false, erro: "Seu perfil não avalia trabalhos." };
    if (bloqueado(a)) return FECHADO;
    const id = String(data?.id || "");
    let p = null;
    try {
      p = await base44.entities.Participante.get(id);
    } catch {
      p = null;
    }
    if (!ehSubmissao(p)) return { ok: false, erro: "Trabalho não encontrado." };
    if (situacao(p.avaliacao) === "negado") return { ok: false, erro: "Este trabalho foi recusado e não recebe ficha de avaliação." };

    const entrada = Array.isArray(data?.notas) ? data.notas : [];
    const notas = CRITERIOS_FICHA.map((_, k) => normalizarNota(entrada[k]));
    if (notas.some((n) => n === undefined)) return { ok: false, erro: "As notas devem estar entre 0 e 10." };

    const existentes = await todos(base44.entities.FichaAvaliacao.filter({ participante_id: p.id }));
    const avaliadores = a.gestao ? await avaliadoresDisponiveis(base44, context.user, existentes) : [];
    const alvo = avaliadorAlvo(a, context.user, data, avaliadores);
    if (!alvo) return { ok: false, erro: "Selecione o avaliador antes de lançar a ficha." };
    const registro = {
      participante_id: p.id,
      avaliador_email: alvo.chave,
      avaliador_nome: alvo.nome,
      notas,
      total: somaNotas(notas),
      completa: notasCompletas(notas),
      observacoes: String(data?.observacoes || "").slice(0, 2000),
    };
    const dele = (lista) => lista.filter((f) => minusculo(f.avaliador_email) === alvo.chave);
    const minhas = dele(existentes);
    const minha = minhas.length ? minhas.reduce(melhorFicha) : null;
    if (minha) await base44.entities.FichaAvaliacao.update(minha.id, registro);
    else await base44.entities.FichaAvaliacao.create(registro);
    // Dois salvamentos ao mesmo tempo podem criar duas fichas: mantém a mais recente e apaga as demais.
    const agora = dele(await todos(base44.entities.FichaAvaliacao.filter({ participante_id: p.id })));
    if (agora.length > 1) {
      const fica = agora.reduce(melhorFicha);
      await Promise.all(agora.filter((f) => f.id !== fica.id).map((f) => base44.entities.FichaAvaliacao.delete(f.id).catch(() => null)));
    }
    return { ok: true, total: registro.total, completa: registro.completa, salvo_em: new Date().toISOString(), avaliador: alvo };
  });

// Andamento das fichas (administração e suporte), atualizado a cada ficha salva: quantos trabalhos
// já têm ficha, as últimas fichas lançadas (quem avaliou, qual trabalho, nota e horário) e o total por professor.
export const resumoFichas = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    const a = await acesso(base44, context.user);
    if (!a.gestao) return { ok: false, erro: "Seu perfil não acessa este resumo." };

    const [inscritos, fichas, equipe] = await Promise.all([
      listarTudo(base44.entities.Participante, "-created_date"),
      listarTudo(base44.entities.FichaAvaliacao, "-updated_date").then(fichasUnicas),
      listarTudo(base44.entities.Equipe).catch(() => []),
    ]);
    // Nome do cadastro da equipe tem preferência sobre o nome gravado na ficha.
    const nomeEquipe = new Map(equipe.map((m) => [minusculo(m.email), String(m.nome || "").trim()]));
    const nomeDe = (f) => nomeEquipe.get(minusculo(f.avaliador_email)) || f.avaliador_nome || f.avaliador_email;
    // Trabalhos que vão à apresentação: submissões que não foram negadas.
    const trabalhos = inscritos.filter((p) => ehSubmissao(p) && p.avaliacao !== "negado");
    const porId = new Map(trabalhos.map((p) => [p.id, p]));
    const doTrabalho = fichas.filter((f) => porId.has(f.participante_id));

    let comFicha = 0;
    let andamento = 0;
    const porTrabalho = new Map();
    for (const f of doTrabalho) {
      const l = porTrabalho.get(f.participante_id) || [];
      l.push(f);
      porTrabalho.set(f.participante_id, l);
    }
    // Trabalhos avaliados por mais de um professor (explica fichas concluídas > trabalhos com ficha).
    const completasDe = (l) => l.filter((f) => f.completa).length;
    let multi = 0;
    let maxAval = 0;
    for (const l of porTrabalho.values()) {
      if (l.some((f) => f.completa)) comFicha++;
      else andamento++;
      const c = completasDe(l);
      if (c > 1) multi++;
      if (c > maxAval) maxAval = c;
    }

    // Mesmos números separados por modalidade (banner x comunicação oral).
    const modalidades = new Map(
      Object.entries(FORMATOS).map(([chave, rotulo]) => [chave, { chave, rotulo, total: 0, com_ficha: 0, andamento: 0, sem_ficha: 0, fichas: 0 }]),
    );
    for (const p of trabalhos) {
      const chave = FORMATOS[p.formato] ? p.formato : "sem";
      if (!modalidades.has(chave)) modalidades.set(chave, { chave, rotulo: "Sem modalidade", total: 0, com_ficha: 0, andamento: 0, sem_ficha: 0, fichas: 0 });
      const m = modalidades.get(chave);
      const l = porTrabalho.get(p.id) || [];
      m.total++;
      // Uma ficha por trabalho: com 2 avaliadores, as duas contam como uma só (nota = média).
      m.fichas += completasDe(l) ? 1 : 0;
      if (completasDe(l) > 1) m.multi = (m.multi || 0) + 1;
      if (l.some((f) => f.completa)) m.com_ficha++;
      else if (l.length) m.andamento++;
      else m.sem_ficha++;
    }

    // Por dia de apresentação (cronograma): total de trabalhos do dia e quantos já têm ficha.
    const vazio = (chave, rotulo) => ({ chave, rotulo, total: 0, com_ficha: 0, andamento: 0, sem_ficha: 0, fichas: 0 });
    const dias = new Map(DIAS_CRONOGRAMA.map((d) => [d.dia, vazio(d.dia, d.longo)]));
    for (const p of trabalhos) {
      const dia = apresentacaoDe(p.id)?.dia;
      const chave = dias.has(dia) ? dia : "fora";
      if (!dias.has(chave)) dias.set(chave, vazio("fora", "Fora do cronograma"));
      const d = dias.get(chave);
      const l = porTrabalho.get(p.id) || [];
      d.total++;
      d.fichas += completasDe(l) ? 1 : 0;
      if (completasDe(l) > 1) d.multi = (d.multi || 0) + 1;
      if (l.some((f) => f.completa)) d.com_ficha++;
      else if (l.length) d.andamento++;
      else d.sem_ficha++;
    }

    const professores = new Map();
    for (const f of doTrabalho) {
      const chave = minusculo(f.avaliador_email);
      const x = professores.get(chave) || { nome: nomeDe(f), completas: 0, incompletas: 0, ultima: null };
      if (f.completa) x.completas++;
      else x.incompletas++;
      const quando = f.updated_date || f.created_date;
      if (!x.ultima || quando > x.ultima) x.ultima = quando;
      professores.set(chave, x);
    }

    // Últimas avaliações: uma linha por trabalho. Com mais de um avaliador, as fichas aparecem juntas
    // (nomes dos professores e nota = média das fichas completas). Nada é apagado no banco.
    const lancadas = doTrabalho.filter((f) => f.completa || (Array.isArray(f.notas) && f.notas.some((n) => typeof n === "number")));
    const grupos = new Map();
    for (const f of lancadas) {
      const g = grupos.get(f.participante_id) || [];
      g.push(f);
      grupos.set(f.participante_id, g);
    }
    const ultimas = [...grupos.values()]
      .map((g) => {
        const completasG = g.filter((x) => x.completa);
        const base = completasG.length ? completasG : g;
        const nomes = [...new Set(base.map(nomeDe))];
        const em = g.map((x) => x.updated_date || x.created_date || "").sort().pop();
        return { ...g[0], _nomes: nomes, _base: base, _em: em };
      })
      .sort((x, y) => (x._em < y._em ? 1 : -1))
      .slice(0, 60)
      .map((f) => {
        const p = porId.get(f.participante_id);
        const totais = f._base.map((x) => x.total ?? somaNotas(x.notas));
        return {
          id: f.participante_id,
          avaliador: f._nomes.length > 1 ? `${f._nomes.slice(0, -1).join(", ")} e ${f._nomes.at(-1)}` : f._nomes[0],
          avaliadores: f._nomes.length,
          trabalho: p?.titulo || "Sem título",
          curso: cursoPadrao(p?.curso || ""),
          formato: p?.formato,
          modalidade: FORMATOS[p?.formato] || "",
          total: totais.length > 1 ? media(totais) : totais[0],
          completa: f._base.some((x) => x.completa),
          em: f._em,
        };
      });

    return {
      ok: true,
      atualizado_em: new Date().toISOString(),
      totais: {
        total: trabalhos.length,
        com_ficha: comFicha,
        andamento,
        sem_ficha: trabalhos.length - comFicha - andamento,
        fichas: comFicha,
        multi,
        max_avaliadores: maxAval,
      },
      por_modalidade: [...modalidades.values()].filter((m) => m.total),
      por_dia: [...dias.values()].filter((d) => d.total),
      ultimas,
      professores: [...professores.values()].sort((x, y) => y.completas - x.completas || x.nome.localeCompare(y.nome, "pt-BR")),
    };
  });

// Ranking (administração e suporte): média das fichas completas de cada trabalho.
// Médias iguais desempatam pela ordem alfabética do nome do apresentador (feito na tela; avaliadores não contam).
export const rankingFichas = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    const a = await acesso(base44, context.user);
    if (!a.verNotas) return { ok: false, erro: "Seu perfil não tem acesso às notas das fichas." };
    const [inscritos, fichas] = await Promise.all([
      listarTudo(base44.entities.Participante, "-created_date"),
      listarTudo(base44.entities.FichaAvaliacao).then(fichasUnicas),
    ]);
    const porTrabalho = new Map();
    for (const f of fichas) {
      if (!f.completa) continue;
      const l = porTrabalho.get(f.participante_id) || [];
      l.push(f.total ?? somaNotas(f.notas));
      porTrabalho.set(f.participante_id, l);
    }
    const trabalhos = inscritos
      .filter(ehSubmissao)
      .filter((p) => situacao(p.avaliacao) !== "negado")
      .map((p) => {
        const totais = porTrabalho.get(p.id) || [];
        return {
          id: p.id,
          titulo: p.titulo || "",
          nome: p.nome || "",
          coautores: Array.isArray(p.coautores) ? p.coautores.filter(Boolean) : [],
          curso: cursoPadrao(p.curso || ""),
          disciplina: p.disciplina || "Sem disciplina",
          formato: p.formato,
          fichas: totais.length,
          media: media(totais),
          minima: totais.length ? Math.min(...totais) : null,
          maxima: totais.length ? Math.max(...totais) : null,
        };
      });
    return { ok: true, atualizado_em: new Date().toISOString(), trabalhos };
  });

// Detalhes de um trabalho do ranking (administração e suporte): dados da inscrição e as fichas de cada avaliador.
export const detalheRanking = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator((d) => ({ id: String(d?.id || "").slice(0, 100) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const a = await acesso(base44, context.user);
    if (!a.verNotas) return { ok: false, erro: "Seu perfil não tem acesso às notas das fichas." };
    let p = null;
    try {
      p = await base44.entities.Participante.get(data.id);
    } catch {
      p = null;
    }
    if (!ehSubmissao(p)) return { ok: false, erro: "Trabalho não encontrado." };
    const [fichas, equipe] = await Promise.all([
      todos(base44.entities.FichaAvaliacao.filter({ participante_id: p.id })).then(fichasUnicas),
      listarTudo(base44.entities.Equipe).catch(() => []),
    ]);
    const nomeEquipe = new Map(equipe.map((m) => [minusculo(m.email), String(m.nome || "").trim()]));
    const nomeDe = (f) => nomeEquipe.get(minusculo(f.avaliador_email)) || f.avaliador_nome || f.avaliador_email || "Avaliador";
    return {
      ok: true,
      trabalho: {
        id: p.id,
        tipo: p.tipo,
        nome: p.nome,
        email: p.email,
        telefone: p.telefone,
        matricula: p.matricula || "",
        instituicao: p.tipo === "aluno" ? p.instituicao || INSTITUICAO_ALUNO : p.instituicao || "",
        curso: cursoPadrao(p.curso || ""),
        disciplina: p.disciplina || "",
        formato: p.formato,
        apresentacao: semHorario(apresentacaoDe(p.id)),
        titulo: p.titulo || "",
        resumo: p.resumo || "",
        coautores: Array.isArray(p.coautores) ? p.coautores.filter(Boolean) : [],
        cpf: mascararCpf(p.cpf),
        arquivo_nome: p.arquivo_nome || "",
        arquivo_tamanho: p.arquivo_tamanho || 0,
        tem_arquivo: Boolean(p.arquivo_uri),
        criado_em: p.created_date || "",
        apresentou: p.apresentou === true,
      },
      fichas: fichas
        .map((f) => ({
          id: f.id,
          avaliador: nomeDe(f),
          completa: Boolean(f.completa),
          notas: notasDe(f),
          total: f.total ?? somaNotas(f.notas),
          observacoes: f.observacoes || "",
          atualizado_em: f.updated_date || f.created_date || null,
        }))
        .sort((x, y) => Number(y.completa) - Number(x.completa) || x.avaliador.localeCompare(y.avaliador, "pt-BR")),
    };
  });

// Progresso das fichas de cada avaliador (administração e suporte), para a aba "Avaliação por Professor".
export const resumoPorAvaliador = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    const a = await acesso(base44, context.user);
    if (!a.gestao) return { ok: false, erro: "Apenas administração e suporte veem as fichas por professor." };
    const [inscritos, fichas] = await Promise.all([
      listarTudo(base44.entities.Participante, "-created_date"),
      listarTudo(base44.entities.FichaAvaliacao, "-updated_date").then(fichasUnicas),
    ]);
    // Mesma base do indicador: trabalhos que vão à apresentação (sem os negados).
    const total = inscritos.filter((p) => ehSubmissao(p) && situacao(p.avaliacao) !== "negado").length;

    const porAvaliador = new Map();
    for (const f of fichas) {
      const chave = minusculo(f.avaliador_email);
      if (!chave) continue;
      const r = porAvaliador.get(chave) || { completas: 0, iniciadas: 0, totais: [], ultima: null };
      if (f.completa) {
        r.completas += 1;
        r.totais.push(f.total ?? somaNotas(f.notas));
      } else r.iniciadas += 1;
      const quando = f.updated_date || f.created_date;
      if (quando && (!r.ultima || quando > r.ultima)) r.ultima = quando;
      porAvaliador.set(chave, r);
    }

    const lista = (await avaliadoresDisponiveis(base44, context.user, fichas)).map((av) => {
      const r = porAvaliador.get(av.chave) || { completas: 0, iniciadas: 0, totais: [], ultima: null };
      return {
        chave: av.chave,
        nome: av.nome,
        perfil: av.perfil || "",
        completas: r.completas,
        iniciadas: r.iniciadas,
        media: media(r.totais),
        ultima: r.ultima,
      };
    });
    return { ok: true, total_trabalhos: total, avaliadores: lista };
  });