// Limite de tentativas por origem e por destinatário (somente servidor).
// O contador fica no banco, compartilhado por todas as instâncias do servidor: guardar só na
// memória não serve, porque cada instância teria o seu contador e o limite seria multiplicado
// (e zerado a cada reinício).
import { getRequest } from "@tanstack/react-start/server";

// Reserva local: usada apenas se o contador compartilhado falhar, para a página não cair.
const baldes = new Map();

function naMemoria(chave, maximo, janelaMs) {
  const agora = Date.now();
  const atual = baldes.get(chave);
  if (!atual || agora - atual.inicio >= janelaMs) {
    baldes.set(chave, { inicio: agora, total: 1 });
    if (baldes.size > 5000) {
      for (const [k, v] of baldes) if (agora - v.inicio >= janelaMs) baldes.delete(k);
    }
    return true;
  }
  atual.total += 1;
  return atual.total <= maximo;
}

// IP de quem chamou. Só o cf-connecting-ip é confiável: quem o define é o Cloudflare e o
// visitante não consegue falsificá-lo. Sem ele, tudo cai no mesmo balde "desconhecido"
// (mais restritivo), em vez de aceitar um x-forwarded-for inventado pelo visitante.
export function ipDoPedido() {
  const doCloudflare = getRequest()?.headers?.get("cf-connecting-ip");
  return (doCloudflare && String(doCloudflare).split(",")[0].trim()) || "desconhecido";
}

// Registra a tentativa e diz se ainda está dentro do limite da janela.
export async function permitir(base44, chave, maximo, janelaMs) {
  const agora = Date.now();
  const expira_em = new Date(agora + janelaMs).toISOString();
  try {
    const registros = await base44.entities.FreioTentativa.filter({ chave });
    const registro = registros[0];
    let total = 1;
    if (!registro) {
      await base44.entities.FreioTentativa.create({ chave, total, expira_em });
    } else if (Date.parse(registro.expira_em) > agora) {
      total = Number(registro.total || 0) + 1;
      await base44.entities.FreioTentativa.update(registro.id, { total });
    } else {
      await base44.entities.FreioTentativa.update(registro.id, { total, expira_em });
    }
    // De vez em quando, apaga as janelas já vencidas.
    if (Math.random() < 0.02) {
      base44.entities.FreioTentativa.deleteMany({ expira_em: { $lt: new Date(agora).toISOString() } }).catch(() => {});
    }
    return total <= maximo;
  } catch {
    return naMemoria(chave, maximo, janelaMs);
  }
}
// Só lê o contador (sem registrar tentativa): quantas vezes a chave foi usada na janela atual.
export async function contagemAtual(base44, chave) {
  try {
    const registro = (await base44.entities.FreioTentativa.filter({ chave }))[0];
    if (!registro || !(Date.parse(registro.expira_em) > Date.now())) return 0;
    return Number(registro.total || 0);
  } catch {
    return 0;
  }
}
