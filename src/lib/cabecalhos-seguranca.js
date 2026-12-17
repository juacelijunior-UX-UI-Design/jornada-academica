// Cabeçalhos de segurança das respostas do site publicado (defesa em profundidade).
// Complementam os que a hospedagem já envia (HSTS, X-Frame-Options, nosniff, Referrer-Policy).
// Só valem nos domínios do site publicado: a pré-visualização do editor abre o app dentro de um
// iframe e deixaria de funcionar com frame-ancestors 'none'.
import { createMiddleware } from "@tanstack/react-start";

const DOMINIOS_PUBLICADOS = ["6jornadaacaduninassau.com", "www.6jornadaacaduninassau.com", "6jornadaacaduninassau.base44.app"];

// Política mínima: não restringe scripts nem estilos (a plataforma injeta os seus), mas impede
// que o site seja embutido em outro (clickjacking), que plugins sejam carregados, que a base dos
// links seja trocada por HTML injetado e que formulários enviem dados para fora do site.
const CSP = [
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join("; ");

const CABECALHOS = {
  "Content-Security-Policy": CSP,
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

function hostDe(request) {
  try {
    return new URL(request.url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

export const cabecalhosSegurancaMiddleware = createMiddleware({ type: "request" }).server(async ({ next, request }) => {
  const result = await next();
  if (!DOMINIOS_PUBLICADOS.includes(hostDe(request)) || !result?.response) return result;
  try {
    for (const [nome, valor] of Object.entries(CABECALHOS)) result.response.headers.set(nome, valor);
    return result;
  } catch {
    // Resposta com cabeçalhos imutáveis: refaz a resposta com os mesmos dados e os cabeçalhos novos.
    const headers = new Headers(result.response.headers);
    for (const [nome, valor] of Object.entries(CABECALHOS)) headers.set(nome, valor);
    const response = new Response(result.response.body, {
      status: result.response.status,
      statusText: result.response.statusText,
      headers,
    });
    return { ...result, response };
  }
});
