// Envio de e-mail pela conta Gmail conectada (somente servidor).
const ENDPOINT = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";

const bytes = (texto) => new TextEncoder().encode(texto);

function binario(b) {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return s;
}

const base64 = (b) => btoa(binario(b));

// Linhas de 76 colunas, como pede o padrão MIME.
const emLinhas = (b64) => b64.replace(/(.{76})/g, "$1\r\n");

// O assunto é sempre codificado em UTF-8 para os acentos chegarem certos.
const assuntoCodificado = (texto) => `=?UTF-8?B?${base64(bytes(texto))}?=`;

// Versão em texto simples do HTML (os filtros de spam desconfiam de e-mail só com HTML).
function textoSimples(html) {
  return String(html)
    .replace(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gis, "$2: $1")
    .replace(/<(br|\/p|\/div|\/h1|\/li)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*/g, "\n\n")
    .trim();
}

// Nome que aparece como remetente (o endereço continua sendo o da conta Gmail conectada).
const NOME_REMETENTE = "6ª Jornada Acadêmica · UNINASSAU";

// Endereço da conta conectada (escopo "email"), para montar o remetente com nome e o descadastro.
async function emailDaConta(accessToken) {
  try {
    const r = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!r.ok) return "";
    const j = await r.json();
    return String(j?.email || "");
  } catch {
    return "";
  }
}

function montarMime({ para, assunto, html, imagem, remetente }) {
  const limite = `jornada-${Math.random().toString(36).slice(2)}`;
  const alternativo = `alt-${Math.random().toString(36).slice(2)}`;
  const cabecalhoRemetente = remetente
    ? [
        // Remetente com nome reconhecível + endereço de resposta e descadastro: sinais que os provedores
        // usam para decidir entre caixa de entrada e spam.
        `From: ${assuntoCodificado(NOME_REMETENTE)} <${remetente}>`,
        `Reply-To: ${remetente}`,
        `List-Unsubscribe: <mailto:${remetente}?subject=Descadastrar>`,
      ]
    : [];
  const partes = [
    ...cabecalhoRemetente,
    `To: ${para}`,
    `Subject: ${assuntoCodificado(assunto)}`,
    "MIME-Version: 1.0",
    "Content-Language: pt-BR",
    `Content-Type: multipart/related; boundary="${limite}"`,
    "",
    `--${limite}`,
    // Texto simples + HTML (multipart/alternative): melhora a entrega na caixa de entrada.
    `Content-Type: multipart/alternative; boundary="${alternativo}"`,
    "",
    `--${alternativo}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    emLinhas(base64(bytes(textoSimples(html)))),
    `--${alternativo}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    emLinhas(base64(bytes(html))),
    `--${alternativo}--`,
  ];
  if (imagem) {
    partes.push(
      `--${limite}`,
      'Content-Type: image/png; name="ingresso.png"',
      "Content-ID: <ingresso@jornada>",
      'Content-Disposition: inline; filename="ingresso.png"',
      "Content-Transfer-Encoding: base64",
      "",
      emLinhas(base64(imagem))
    );
  }
  partes.push(`--${limite}--`, "");
  return partes.join("\r\n");
}

// Devolve true quando o Gmail aceitou a mensagem.
export async function enviarPorGmail(base44, { para, assunto, html, imagem }) {
  const conectores = (base44.asServiceRole ?? base44).connectors;
  const { accessToken } = await conectores.getConnection("gmail");
  const remetente = await emailDaConta(accessToken);
  const raw = base64(bytes(montarMime({ para, assunto, html, imagem, remetente })))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const resposta = await fetch(ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw }),
  });
  return resposta.ok;
}