// Proteção das páginas públicas e aviso ao administrador (somente servidor).
// Duas camadas: um freio por origem em cada rota pública e um e-mail de alerta
// quando o freio estoura ou quando alguém erra os dados de identificação repetidas vezes.
import { enviarPorGmail } from "@/lib/gmail.server";
import { contagemAtual, ipDoPedido, permitir } from "@/lib/limite.server";

// Quem recebe os avisos de segurança do site.
export const EMAIL_SEGURANCA = "juacelijunior@gmail.com";

// Um aviso por tipo a cada meia hora, para o aviso não virar spam na caixa de entrada.
const INTERVALO_AVISO = 30 * 60 * 1000;
const ultimoAviso = new Map();

const escapar = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const agoraBr = () => new Date().toLocaleString("pt-BR", { timeZone: "America/Fortaleza" });

// O aviso leva só o necessário para investigar: nada de CPF, e-mail ou nome de participante.
function htmlAviso({ tipo, detalhe, rota, ip }) {
  const linha = (rotulo, valor) =>
    valor
      ? `<tr><td style="padding:6px 10px;border-top:1px solid #d5dbea;font-size:13px;color:#5b6480;white-space:nowrap">${rotulo}</td><td style="padding:6px 10px;border-top:1px solid #d5dbea;font-size:13px;color:#1a1f36">${escapar(valor)}</td></tr>`
      : "";
  return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#1a1f36">
  <div style="background:#011c63;border-bottom:4px solid #ffcb0c;padding:16px 22px;border-radius:12px 12px 0 0">
    <p style="margin:0;color:#ffcb0c;font-weight:bold;font-size:12px;letter-spacing:.08em">6ª JORNADA ACADÊMICA · UNINASSAU TERESINA</p>
    <h1 style="margin:6px 0 0;color:#fff;font-size:19px">Alerta de segurança</h1>
  </div>
  <div style="border:1px solid #d5dbea;border-top:0;padding:20px 22px;border-radius:0 0 12px 12px">
    <p style="margin:0 0 14px;font-size:15px"><strong>${escapar(tipo)}</strong></p>
    <table style="width:100%;border-collapse:collapse;border:1px solid #d5dbea">
      ${linha("Quando", agoraBr())}
      ${linha("Origem (IP)", ip)}
      ${linha("Área do site", rota)}
      ${linha("Detalhe", detalhe)}
    </table>
    <p style="margin:14px 0 0;font-size:13px;line-height:1.5;color:#5b6480">Este aviso não contém dados pessoais. Se a atividade for legítima, basta ignorar a mensagem.</p>
  </div>
</div>`;
}

// Manda o aviso por e-mail. Nunca interrompe a resposta ao visitante.
export async function alertarSeguranca(base44, { tipo, detalhe = "", rota = "" }) {
  const ip = ipDoPedido();
  const agora = Date.now();
  if (agora - (ultimoAviso.get(tipo) || 0) < INTERVALO_AVISO) return false;
  ultimoAviso.set(tipo, agora);
  try {
    return await enviarPorGmail(base44, {
      para: EMAIL_SEGURANCA,
      assunto: `[Segurança] ${tipo} · 6ª Jornada Acadêmica`,
      html: htmlAviso({ tipo, detalhe, rota, ip }),
    });
  } catch {
    return false;
  }
}

// Freio por origem: devolve true enquanto o visitante está dentro do limite da janela.
// Ao estourar, avisa o administrador e devolve false (a função responde como se nada existisse).
export async function freio(base44, chave, maximo, janelaMs, descricao) {
  if (await permitir(base44, `${chave}:${ipDoPedido()}`, maximo, janelaMs)) return true;
  await alertarSeguranca(base44, {
    tipo: "Excesso de tentativas",
    detalhe: `${descricao}: mais de ${maximo} tentativas em ${Math.round(janelaMs / 60000)} minutos.`,
    rota: chave,
  });
  return false;
}

// Freio geral: soma os pedidos de TODOS os acessos, sem separar por origem.
// É o que segura um ataque distribuído (muitos endereços diferentes), que o freio por origem não vê.
export async function freioGeral(base44, chave, maximo, janelaMs, descricao) {
  if (await permitir(base44, `${chave}:geral`, maximo, janelaMs)) return true;
  await alertarSeguranca(base44, {
    tipo: "Volume anormal de pedidos",
    detalhe: `${descricao}: mais de ${maximo} pedidos em ${Math.round(janelaMs / 60000)} minutos, somando todos os acessos.`,
    rota: chave,
  });
  return false;
}

// Modo protegido: se, somando TODOS os acessos, houver mais de LIMITE_FALHAS_GERAL tentativas com dados
// que não conferem em uma hora, a consulta passa a exigir login com o mesmo e-mail informado.
// É o que segura um teste de dados vindo de muitos endereços (que o freio por origem não vê), sem
// travar o site para ninguém: quem é dono dos dados entra com a conta e consulta normalmente.
const LIMITE_FALHAS_GERAL = 150;
const JANELA_FALHAS_GERAL = 60 * 60 * 1000;
const chaveFalhaGeral = (rota) => `falha-geral:${rota}`;

// Conta as tentativas com dados que não conferem (CPF, e-mail, matrícula ou código).
// Ao passar de 10 em 15 minutos, avisa: é o sinal típico de alguém testando dados de outras pessoas.
export async function falhaIdentificacao(base44, rota, descricao) {
  if (!(await permitir(base44, chaveFalhaGeral(rota), LIMITE_FALHAS_GERAL, JANELA_FALHAS_GERAL))) {
    await alertarSeguranca(base44, {
      tipo: "Modo protegido ativado",
      detalhe: `${descricao}: mais de ${LIMITE_FALHAS_GERAL} tentativas com dados que não conferem em 1 hora, somando todos os acessos. Por 1 hora, a consulta exige login com o mesmo e-mail.`,
      rota,
    });
  }
  if (await permitir(base44, `falha:${rota}:${ipDoPedido()}`, 10, 15 * 60 * 1000)) return;
  await alertarSeguranca(base44, {
    tipo: "Tentativas com dados que não conferem",
    detalhe: `${descricao}: mais de 10 tentativas em 15 minutos.`,
    rota,
  });
}

export async function modoProtegido(base44, rota) {
  return (await contagemAtual(base44, chaveFalhaGeral(rota))) > LIMITE_FALHAS_GERAL;
}

// E-mail da conta logada que fez o pedido (já confirmado por código no cadastro), ou "" se anônimo.
export async function emailDaSessao(context) {
  try {
    const user = await context.getBase44().auth.me();
    return String(user?.email || "").trim().toLowerCase();
  } catch {
    return "";
  }
}
