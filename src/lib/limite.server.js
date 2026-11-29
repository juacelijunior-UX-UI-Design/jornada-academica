// Limite simples de tentativas por origem e por destinatário (somente servidor).
import { getRequest } from "@tanstack/react-start/server";

const baldes = new Map();

function limpar(agora, janelaMs) {
  for (const [chave, valor] of baldes) if (agora - valor.inicio >= janelaMs) baldes.delete(chave);
}

// IP de quem chamou, como o Cloudflare informa.
export function ipDoPedido() {
  const headers = getRequest()?.headers;
  const ip = headers?.get("cf-connecting-ip") || headers?.get("x-forwarded-for") || "";
  return String(ip).split(",")[0].trim() || "desconhecido";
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