import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";
import { todos } from "@/lib/jornada.server";
import { EMAIL, acessoDe, permitido } from "@/lib/painel-equipe.server";
import { PERFIS_GESTAO } from "@/lib/perfis";
import { REDES } from "@/lib/evento";

// Comunicado aos trabalhos aprovados: datas e horários das apresentações no Instagram da Jornada.
// Cada envio fica registrado (AvisoEnviado) para não repetir e para continuar depois, se o Gmail
// atingir o limite diário. O painel chama em lotes até não restar ninguém.
const CAMPANHA = "apresentacao-instagram-2026";
// Lotes pequenos e espaçados: disparo rápido em sequência é um dos sinais que levam ao spam.
const LOTE = 15;
const MODALIDADE = { banner: "Banner", comunicacao_oral: "Comunicação Oral" };
const ASSUNTO = "6ª Jornada Acadêmica UNINASSAU – Trabalho aprovado: confira a data e o horário da sua apresentação";

const escapar = (s) =>
  String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));

function htmlAviso(p) {
  const nome = escapar(String(p.nome || "").trim() || "participante");
  const titulo = escapar(p.titulo || "sem título");
  const modalidade = escapar(MODALIDADE[p.formato] || "Não informada");
  const insta = REDES.instagram;
  const usuario = REDES.usuario || "@vi_jornadaacademicauninassau";
  const par = 'style="margin:0 0 14px;font-size:15px;line-height:1.6"';
  return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#1a1f36">
  <div style="background:#011c63;border-bottom:4px solid #ffcb0c;padding:18px 22px;border-radius:12px 12px 0 0">
    <p style="margin:0;color:#ffcb0c;font-weight:bold;font-size:13px;letter-spacing:.08em">6ª JORNADA ACADÊMICA · UNINASSAU TERESINA</p>
    <h1 style="margin:6px 0 0;color:#fff;font-size:21px">Trabalho aprovado: confira a data e o horário da sua apresentação</h1>
  </div>
  <div style="border:1px solid #d5dbea;border-top:0;padding:22px;border-radius:0 0 12px 12px">
    <p style="margin:0 0 14px;font-size:15px">Prezado(a) ${nome},</p>
    <p ${par}>Cumprimentamos Vossa Senhoria e informamos, com satisfação, que o trabalho <strong>“${titulo}”</strong>, submetido na modalidade <strong>${modalidade}</strong>, foi <strong>aprovado</strong> pela Comissão Científica da 6ª Jornada Acadêmica da UNINASSAU Teresina.</p>
    <p ${par}>O evento será realizado nos dias <strong>09 e 10 de dezembro de 2026</strong>, nas dependências da UNINASSAU Teresina.</p>
    <p ${par}><strong>Informamos que as datas e os horários das apresentações já foram divulgados</strong> no perfil oficial da Jornada no Instagram:</p>
    <p style="margin:0 0 16px;text-align:center"><a href="${insta}" style="display:inline-block;background:#ffcb0c;color:#011c63;font-weight:bold;text-decoration:none;padding:13px 24px;border-radius:10px;font-size:16px">${escapar(usuario)}</a><br><a href="${insta}" style="color:#0040ce;font-size:13px">${insta}</a></p>
    <p ${par}>Solicitamos que acesse o perfil e confira, com antecedência, o dia e o horário da sua apresentação. Recomendamos chegar com antecedência ao local e seguir as normas do edital quanto ao formato da apresentação.</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;background:#fff8db;border-left:4px solid #ffcb0c;padding:10px 12px">Informamos ainda que cada apresentador(a) é responsável por levar os próprios equipamentos e materiais necessários à apresentação, como <strong>notebook, carregador, adaptadores (HDMI/VGA), pen drive com a apresentação salva</strong> e, no caso da modalidade Banner, <strong>o banner já impresso</strong>. Recomendamos testar os arquivos com antecedência.</p>
    <p ${par}>Pedimos que repasse esta informação aos coautores do trabalho.</p>
    <p ${par}>Em caso de dúvidas, entre em contato com a organização do evento.</p>
    <p style="margin:18px 0 0;font-size:15px;line-height:1.5">Atenciosamente,<br><strong>Comissão Organizadora</strong><br>6ª Jornada Acadêmica – UNINASSAU Teresina<br><a href="https://6jornadaacaduninassau.com" style="color:#0040ce">6jornadaacaduninassau.com</a></p>
  </div>
</div>`;
}

async function aprovados(base44) {
  const lista = await todos(base44.entities.Participante.filter({ avaliacao: "aprovado" }));
  return lista.filter((p) => p.tipo !== "participante" && EMAIL.test(String(p.email || "").trim()));
}

// modo: "status" (contagem), "teste" (um e-mail de exemplo para quem está logado) ou "lote" (próximo lote).
export const avisarAprovados = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator((d) => ({ modo: ["status", "teste", "lote"].includes(d?.modo) ? d.modo : "status" }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44().asServiceRole;
    const acesso = await acessoDe(base44, context.user);
    if (!permitido(acesso.perfil, PERFIS_GESTAO)) return { ok: false, erro: "Seu perfil não envia comunicados." };

    const [lista, feitos] = await Promise.all([
      aprovados(base44),
      todos(base44.entities.AvisoEnviado.filter({ campanha: CAMPANHA })).catch(() => []),
    ]);
    const jaFoi = new Set(feitos.map((f) => f.participante_id));
    const pendentes = lista.filter((p) => !jaFoi.has(p.id));
    const status = { total: lista.length, enviados: lista.length - pendentes.length, restantes: pendentes.length };
    if (data.modo === "status") return { ok: true, ...status };

    const { enviarPorGmail } = await import("@/lib/gmail.server");
    if (data.modo === "teste") {
      const exemplo = lista[0];
      if (!exemplo) return { ok: false, erro: "Nenhum trabalho aprovado." };
      const para = String(context.user.email || "").trim();
      const ok = await enviarPorGmail(base44, { para, assunto: `[TESTE] ${ASSUNTO}`, html: htmlAviso(exemplo) }).catch(() => false);
      return ok ? { ok: true, teste: true, para, ...status } : { ok: false, erro: "O Gmail recusou o e-mail de teste." };
    }

    // Lote: para no terceiro erro seguido (provável limite diário do Gmail).
    let enviadosLote = 0;
    let errosSeguidos = 0;
    const falhas = [];
    for (const p of pendentes.slice(0, LOTE)) {
      const para = String(p.email).trim();
      let ok = false;
      try {
        ok = await enviarPorGmail(base44, { para, assunto: ASSUNTO, html: htmlAviso(p) });
      } catch {
        ok = false;
      }
      if (ok) {
        enviadosLote++;
        errosSeguidos = 0;
        await base44.entities.AvisoEnviado.create({ campanha: CAMPANHA, participante_id: p.id, email: para, enviado_em: new Date().toISOString() });
      } else {
        falhas.push(para);
        if (++errosSeguidos >= 3) break;
      }
      await pausa(1500);
    }
    return {
      ok: true,
      enviados_lote: enviadosLote,
      falhas,
      parou_por_erro: errosSeguidos >= 3,
      total: status.total,
      enviados: status.enviados + enviadosLote,
      restantes: status.restantes - enviadosLote,
    };
  });
