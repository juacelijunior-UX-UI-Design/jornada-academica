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