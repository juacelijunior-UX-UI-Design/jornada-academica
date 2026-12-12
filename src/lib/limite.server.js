// Limite simples de tentativas por origem e por destinatário (somente servidor).
import { getRequest } from "@tanstack/react-start/server";

const baldes = new Map();

function limpar(agora, janelaMs) {
  for (const [chave, valor] of baldes) if (agora - valor.inicio >= janelaMs) baldes.delete(chave);
}

// IP de quem chamou. Só o cf-connecting-ip é confiável: quem o define é o Cloudflare,
// e o visitante não consegue falsificá-lo.
export function ipDoPedido() {
  const headers = getRequest()?.headers;
  const doCloudflare = headers?.get("cf-connecting-ip");
  if (doCloudflare) return String(doCloudflare).split(",")[0].trim() || "desconhecido";

  // Sem o cabeçalho do Cloudflare, vale apenas a ÚLTIMA entrada do x-forwarded-for
  // (a que o proxy confiável acrescentou). As anteriores vêm do visitante e podem ser inventadas,
  // então usá-las deixaria qualquer um trocar de identidade a cada requisição.
  const repassados = String(headers?.get("x-forwarded-for") || "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  return repassados.length ? repassados[repassados.length - 1] : "desconhecido";
}

// Registra uma tentativa e diz se ainda está dentro do limite da janela.
export function permitir(chave, maximo, janelaMs) {
  const agora = Date.now();
  const atual = baldes.get(chave);
  if (!atual || agora - atual.inicio >= janelaMs) {
    baldes.set(chave, { inicio: agora, total: 1 });
    if (baldes.size > 5000) limpar(agora, janelaMs);
    return true;
  }
  atual.total += 1;
  return atual.total <= maximo;
}