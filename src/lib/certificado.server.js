// Código de autenticidade do certificado (XXXX-XXXX-XXXX), guardado no registro Certificado.
import { todos } from "@/lib/jornada.server";

export function novoCodigo() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const h = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return `${h.slice(0, 4)}-${h.slice(4, 8)}-${h.slice(8, 12)}`;
}

export const CODIGO_VALIDO = /^[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/;

// Certificado de organização (monitor que prestou serviço): um registro por membro da Equipe.
export async function garantirCertificadoOrganizacao(base44, membro, horas) {
  const existentes = await todos(base44.entities.Certificado.filter({ equipe_id: membro.id }));
  const atual = existentes[0];
  if (atual?.codigo) return { codigo: atual.codigo, emitido_em: atual.emitido_em || atual.created_date };
  const codigo = novoCodigo();
  const emitido_em = new Date().toISOString();
  if (atual) {
    await base44.entities.Certificado.update(atual.id, { codigo, emitido_em });
  } else {
    await base44.entities.Certificado.create({
      participante_id: membro.id,
      equipe_id: membro.id,
      tipo: "organizacao",
      nome: membro.nome,
      horas_presentes: horas,
      emitido_em,
      codigo,
    });
  }
  return { codigo, emitido_em };
}

// Devolve o código e a data de emissão do participante, criando o registro do certificado quando ainda não existe.
export async function garantirCertificado(base44, aluno) {
  const existentes = await todos(base44.entities.Certificado.filter({ participante_id: aluno.id }));
  const atual = existentes[0];
  if (atual?.codigo) return { codigo: atual.codigo, emitido_em: atual.emitido_em || atual.created_date };

  const codigo = novoCodigo();
  const emitido_em = new Date().toISOString();
  if (atual) {
    await base44.entities.Certificado.update(atual.id, { codigo, emitido_em });
  } else {
    await base44.entities.Certificado.create({
      participante_id: aluno.id,
      nome: aluno.nome,
      horas_presentes: aluno.horas_presentes,
      percentual: aluno.percentual,
      emitido_em,
      codigo,
    });
  }
  return { codigo, emitido_em };
}

// Nome do coautor normalizado (sem acento, minúsculo, espaços simples): identifica o coautor dentro do trabalho.
export const chaveCoautor = (nome) =>
  String(nome || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// Coautores de um trabalho, sem repetidos e sem o próprio apresentador.
export function coautoresDoTrabalho(trabalho) {
  const proprio = chaveCoautor(trabalho?.nome);
  const vistos = new Set();
  const lista = [];
  for (const bruto of Array.isArray(trabalho?.coautores) ? trabalho.coautores : []) {
    const nome = String(bruto || "").trim().replace(/\s+/g, " ");
    const chave = chaveCoautor(nome);
    if (!chave || chave === proprio || vistos.has(chave)) continue;
    vistos.add(chave);
    lista.push({ nome, chave });
  }
  return lista;
}

// Certificado de coautoria: um registro por coautor e trabalho, com código próprio.
// O participante_id recebe uma chave própria para não se misturar ao certificado de quem submeteu.
export async function garantirCertificadoCoautoria(base44, trabalho, coautor) {
  const participante_id = `coautoria:${trabalho.id}:${coautor.chave}`.slice(0, 200);
  const existentes = await todos(base44.entities.Certificado.filter({ participante_id }));
  const atual = existentes[0];
  if (atual?.codigo) return { codigo: atual.codigo, emitido_em: atual.emitido_em || atual.created_date };
  const codigo = novoCodigo();
  const emitido_em = new Date().toISOString();
  if (atual) {
    await base44.entities.Certificado.update(atual.id, { codigo, emitido_em, nome: coautor.nome });
  } else {
    await base44.entities.Certificado.create({
      participante_id,
      trabalho_id: trabalho.id,
      tipo: "coautoria",
      nome: coautor.nome,
      emitido_em,
      codigo,
    });
  }
  return { codigo, emitido_em };
}
