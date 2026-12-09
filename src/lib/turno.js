// Atividade do turno atual (horário de Brasília), para já vir selecionada no Check-in e na Chamada.
// Manhã até 14:59; noite a partir das 15:00. No turno, a "Apresentações de trabalhos" tem preferência
// (a abertura e o encerramento continuam disponíveis para escolher na lista).

function agoraBrasilia(agora = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(agora)
      .map((x) => [x.type, x.value]),
  );
  return { dia: `${p.year}-${p.month}-${p.day}`, minutos: Number(p.hour) * 60 + Number(p.minute) };
}

const minutosDe = (hhmm) => {
  const [h, m] = String(hhmm || "").split(":").map(Number);
  return Number.isFinite(h) ? h * 60 + (m || 0) : null;
};
const ehNoite = (s) => (minutosDe(s.hora_inicio) ?? 0) >= 13 * 60;
const ehApresentacao = (s) => /apresenta/i.test(String(s.titulo || ""));

export function sessaoDoTurno(sessoes, agora = new Date()) {
  if (!sessoes?.length) return null;
  const { dia, minutos } = agoraBrasilia(agora);
  const noite = minutos >= 15 * 60;
  const ordenar = (lista) =>
    [...lista].sort((a, b) => Number(ehApresentacao(b)) - Number(ehApresentacao(a)) || (minutosDe(a.hora_inicio) ?? 0) - (minutosDe(b.hora_inicio) ?? 0));

  const doDia = sessoes.filter((s) => String(s.data).slice(0, 10) === dia);
  if (doDia.length) {
    const doTurno = doDia.filter((s) => ehNoite(s) === noite);
    return ordenar(doTurno.length ? doTurno : doDia)[0];
  }
  // Fora dos dias do evento: a próxima atividade; depois do evento, a primeira da lista.
  const futuras = sessoes.filter((s) => String(s.data).slice(0, 10) > dia).sort((a, b) => String(a.data).localeCompare(String(b.data)));
  if (futuras.length) {
    const primeiroDia = futuras.filter((s) => s.data === futuras[0].data);
    return ordenar(primeiroDia.filter((s) => !ehNoite(s)).length ? primeiroDia.filter((s) => !ehNoite(s)) : primeiroDia)[0];
  }
  return sessoes[0];
}
