// Resolve o perfil do usuário logado. A lista de perfis (Equipe) só é escrita por administradores.
import { todos } from "@/lib/jornada.server";
import { participantePorEmail } from "@/lib/ingresso.server";
import { temPainel } from "@/lib/perfis";

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function resolverPerfil(base44, user) {
  if (!user?.email) return "visitante";
  if (user.role === "admin") return "administrador";

  const email = String(user.email).toLowerCase();
  const membros = await todos(base44.entities.Equipe.filter({ email }));
  const ativo = membros.find((m) => m.ativo !== false);
  if (ativo?.perfil) return ativo.perfil;

  const p = await participantePorEmail(base44, email);
  if (p) return p.tipo === "aluno" ? "aluno" : "participante";
  return "visitante";
}

// Permissões extras, além do perfil (ex.: a professora que valida o serviço dos monitores).
// O administrador tem todas.
export async function permissoesDe(base44, user, perfil) {
  if (perfil === "administrador") return ["valida_monitores", "checkin"];
  // Fora da administração e do suporte, nenhuma permissão extra vale (painel encerrado para esses perfis).
  if (!user?.email) return [];
  const email = String(user.email).toLowerCase();
  const membros = await todos(base44.entities.Equipe.filter({ email }));
  const ativo = membros.find((m) => m.ativo !== false);
  // Consulta das notas das fichas (só leitura): vale para qualquer membro ativo da equipe com a marcação.
  if (!temPainel(perfil)) return ativo?.ver_notas ? ["ver_notas"] : [];
  const lista = [];
  if (ativo?.ver_notas) lista.push("ver_notas");
  if (ativo?.valida_monitores) lista.push("valida_monitores");
  if (ativo?.faz_checkin) lista.push("checkin");
  return lista;
}

// Check-in por QR: perfis de chamada ou quem tem a permissão extra "checkin" (ex.: um professor).
export async function exigirCheckin(base44, user, perfisChamada) {
  const { perfil, permissoes } = await acessoDe(base44, user);
  if (permitido(perfil, perfisChamada) || permissoes.includes("checkin")) return perfil;
  throw Object.assign(new Error("Seu perfil não tem acesso a este recurso."), { status: 403 });
}

export async function acessoDe(base44, user) {
  const perfil = await resolverPerfil(base44, user);
  const permissoes = await permissoesDe(base44, user, perfil);
  return { perfil, permissoes, nome: user.full_name || "", email: user.email };
}

export const permitido = (perfil, lista) => Boolean(perfil) && lista.includes(perfil);

export function exigirPerfil(perfil, lista) {
  if (!permitido(perfil, lista)) {
    throw Object.assign(new Error("Seu perfil não tem acesso a este recurso."), { status: 403 });
  }
}