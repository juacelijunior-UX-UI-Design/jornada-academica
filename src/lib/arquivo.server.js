// Conferência do arquivo do trabalho direto no armazenamento (somente servidor).
// O navegador pode declarar o nome e o tamanho que quiser: aqui vale o que está gravado.
import { ARQUIVO_EXTENSOES, ARQUIVO_MAX_MB } from "@/lib/validacao";

export const ARQUIVO_MAX_BYTES = ARQUIVO_MAX_MB * 1024 * 1024;

// Só o nome do arquivo: sem caminho, sem caracteres de controle e com tamanho limitado.
export function nomeArquivoSeguro(nome) {
  return String(nome || "")
    .split(/[\\/]/)
    .pop()
    .replace(/[\u0000-\u001f<>:"|?*]/g, "")
    .trim()
    .slice(0, 120);
}

export const extensaoPermitida = (nome) =>
  ARQUIVO_EXTENSOES.some((ext) => String(nome).toLowerCase().endsWith(ext));

// Tamanho real do arquivo no armazenamento. Devolve null quando a URI não é de um arquivo
// deste app ou não pode ser lida, e aí o envio é recusado.
// Só mede: quem chama precisa conferir que a URI é do envio deste pedido e não a de outro
// registro (é o que fn-inscricao faz antes de gravar o arquivo na inscrição).
export async function medirArquivoEnviado(base44, uri) {
  if (!uri || typeof uri !== "string" || uri.length > 500) return null;
  try {
    const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: uri, expires_in: 60 });
    if (!signed_url) return null;
    // Baixa só o primeiro byte: o tamanho total vem no cabeçalho, sem gastar dados.
    const resposta = await fetch(signed_url, { headers: { Range: "bytes=0-0" } });
    await resposta.body?.cancel?.();
    if (!resposta.ok) return null;
    const faixa = String(resposta.headers.get("content-range") || "");
    const total = Number(faixa.split("/")[1]);
    if (Number.isFinite(total) && total > 0) return total;
    // Sem o tamanho total no cabeçalho e com só 1 byte baixado, não dá para saber: recusa.
    if (resposta.status === 206) return null;
    const comprimento = Number(resposta.headers.get("content-length")) || 0;
    return comprimento > 0 ? comprimento : null;
  } catch {
    return null;
  }
}