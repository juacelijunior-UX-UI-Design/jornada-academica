import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";
import { mascararCpf } from "@/lib/validacao";
import { todos } from "@/lib/jornada.server";
import { acessoDe, permitido } from "@/lib/painel-equipe.server";
import { PERFIS_AVALIACAO, PERFIS_GESTAO } from "@/lib/perfis";
import { INSTITUICAO_ALUNO, cursoPadrao } from "@/lib/evento";
import { CRITERIOS_FICHA, normalizarNota, notasCompletas, somaNotas } from "@/lib/ficha";

// Fichas de avaliação: cada avaliador (administração, suporte ou professor) preenche a sua ficha
// por trabalho, com nota de 0 a 10 em cada critério. O total é somado no servidor.

const minusculo = (v) => String(v || "").trim().toLowerCase();
const ehSubmissao = (p) => p && p.tipo !== "participante";
const situacao = (a) => (a === "aprovado" || a === "negado" ? a : "pendente");
const media = (lista) => (lista.length ? Math.round((lista.reduce((s, n) => s + n, 0) / lista.length) * 10) / 10 : null);

async function acesso(base44, user) {
  const a = await acessoDe(base44, user);
  return { ...a, pode: permitido(a.perfil, PERFIS_AVALIACAO), gestao: permitido(a.perfil, PERFIS_GESTAO) };
}

// Lista de trabalhos com a situação da ficha de quem está logado.
export const listarFichas = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44().asServiceRole;
    const a = await acesso(base44, context.user);
    if (!a.pode) return { ok: false, erro: "Seu perfil não avalia trabalhos." };
    const eu = minusculo(context.user.email);

    const [inscritos, fichas] = await Promise.all([
      todos(base44.entities.Participante.list("-created_date")),
      todos(base44.entities.FichaAvaliacao.list("-updated_date")),
    ]);
    const porTrabalho = new Map();
    for (const f of fichas) {
      const l = porTrabalho.get(f.participante_id) || [];
      l.push(f);
      porTrabalho.set(f.participante_id, l);
    }

    const trabalhos = inscritos.filter(ehSubmissao).map((p) => {
      const fs = porTrabalho.get(p.id) || [];
      const minha = fs.find((f) => minusculo(f.avaliador_email) === eu);
      const completas = fs.filter((f) => f.completa);
      return {
        id: p.id,
        titulo: p.titulo || "",
        nome: p.nome || "",
        curso: cursoPadrao(p.curso || ""),
        formato: p.formato,
        avaliacao: situacao(p.avaliacao),
        minha: minha ? { total: minha.total ?? somaNotas(minha.notas), completa: Boolean(minha.completa) } : null,
        fichas: a.gestao ? completas.length : undefined,
        media: a.gestao ? media(completas.map((f) => f.total ?? 0)) : undefined,
      };
    });
    return { ok: true, gestao: a.gestao, nome: a.nome || context.user.full_name || eu, trabalhos };
  });

// Uma ficha: dados do trabalho + a ficha de quem está logado (+ as dos demais, para administração e suporte).
export const obterFicha = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator((d) => ({ id: String(d?.id || "").slice(0, 100) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const a = await acesso(base44, context.user);
    if (!a.pode) return { ok: false, erro: "Seu perfil não avalia trabalhos." };
    let p = null;
    try {
      p = await base44.entities.Participante.get(data.id);
    } catch {
      p = null;
    }
    if (!ehSubmissao(p)) return { ok: false, erro: "Trabalho não encontrado." };
    const eu = minusculo(context.user.email);
    const fichas = await todos(base44.entities.FichaAvaliacao.filter({ participante_id: p.id }));
    const minha = fichas.find((f) => minusculo(f.avaliador_email) === eu) || null;
    const vazio = CRITERIOS_FICHA.map(() => null);
    return {
      ok: true,
      gestao: a.gestao,
      avaliador: a.nome || context.user.full_name || eu,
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
        titulo: p.titulo || "",
        resumo: p.resumo || "",
        coautores: Array.isArray(p.coautores) ? p.coautores : [],
        cpf: mascararCpf(p.cpf),
        arquivo_nome: p.arquivo_nome || "",
        arquivo_tamanho: p.arquivo_tamanho || 0,
        tem_arquivo: Boolean(p.arquivo_uri),
        criado_em: p.created_date || "",
        avaliacao: situacao(p.avaliacao),
      },
      minha: minha
        ? {
            notas: CRITERIOS_FICHA.map((_, k) => (typeof minha.notas?.[k] === "number" ? minha.notas[k] : null)),
            observacoes: minha.observacoes || "",
            atualizado_em: minha.updated_date || minha.created_date,
          }
        : { notas: vazio, observacoes: "", atualizado_em: null },
      outras: a.gestao
        ? fichas
            .filter((f) => f !== minha)
            .map((f) => ({
              id: f.id,
              avaliador: f.avaliador_nome || f.avaliador_email,
              total: f.total ?? somaNotas(f.notas),
              completa: Boolean(f.completa),
              notas: CRITERIOS_FICHA.map((_, k) => (typeof f.notas?.[k] === "number" ? f.notas[k] : null)),
              observacoes: f.observacoes || "",
            }))
        : [],
    };
  });

// Salva (cria ou atualiza) a ficha de quem está logado.
export const salvarFicha = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const a = await acesso(base44, context.user);
    if (!a.pode) return { ok: false, erro: "Seu perfil não avalia trabalhos." };
    const id = String(data?.id || "");
    let p = null;
    try {
      p = await base44.entities.Participante.get(id);
    } catch {
      p = null;
    }
    if (!ehSubmissao(p)) return { ok: false, erro: "Trabalho não encontrado." };

    const entrada = Array.isArray(data?.notas) ? data.notas : [];
    const notas = CRITERIOS_FICHA.map((_, k) => normalizarNota(entrada[k]));
    if (notas.some((n) => n === undefined)) return { ok: false, erro: "As notas devem estar entre 0 e 10." };
    const observacoes = String(data?.observacoes || "").slice(0, 2000);
    const eu = minusculo(context.user.email);
    const registro = {
      participante_id: p.id,
      avaliador_email: eu,
      avaliador_nome: a.nome || context.user.full_name || eu,
      notas,
      total: somaNotas(notas),
      completa: notasCompletas(notas),
      observacoes,
    };
    const existentes = await todos(base44.entities.FichaAvaliacao.filter({ participante_id: p.id }));
    const minha = existentes.find((f) => minusculo(f.avaliador_email) === eu);
    if (minha) await base44.entities.FichaAvaliacao.update(minha.id, registro);
    else await base44.entities.FichaAvaliacao.create(registro);
    return { ok: true, total: registro.total, completa: registro.completa, salvo_em: new Date().toISOString() };
  });
