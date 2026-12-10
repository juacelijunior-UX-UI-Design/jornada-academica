import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Award, ChevronRight, Download, Info, Loader2, Medal, RefreshCw, Trophy } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import TrabalhoDetalhes from "@/components/painel/TrabalhoDetalhes";
import { detalheRanking, rankingFichas } from "@/lib/fn-fichas";
import { CRITERIOS_FICHA, NOTA_MAXIMA_FICHA, formatarNota } from "@/lib/ficha";
import { DISCIPLINAS } from "@/lib/evento";

const MODALIDADE = { banner: "Banner", comunicacao_oral: "Comunicação Oral" };
// Medalhas: ouro, prata e bronze (cada uma com rótulo de texto: a cor nunca fica sozinha).
const MEDALHAS = [
  { fundo: "#e0a100", texto: "#3d2c00", nome: "1º lugar" },
  { fundo: "#9aa3b8", texto: "#1b2236", nome: "2º lugar" },
  { fundo: "#b4690e", texto: "#ffffff", nome: "3º lugar" },
];

// Posição pela média; médias iguais desempatam pela ordem alfabética do nome do apresentador.
// O número de avaliadores não conta.
const ordenar = (a, b) =>
  b.media - a.media || String(a.nome).trim().localeCompare(String(b.nome).trim(), "pt-BR", { sensitivity: "base" });

// Cada trabalho tem a sua posição (1, 2, 3...); só nomes idênticos com a mesma média dividem a posição.
function comPosicao(lista) {
  let pos = 0;
  return lista.map((t, i) => {
    if (i === 0 || ordenar(lista[i - 1], t) !== 0) pos = i + 1;
    return { ...t, posicao: pos };
  });
}

function baixarCsv(grupos, campoGrupo) {
  const linhas = [[campoGrupo, "Posição", "Título", "Apresentador(a)", "Coautores", "Curso", "Disciplina", "Modalidade", "Média", "Avaliadores", "Menor nota", "Maior nota"]];
  for (const g of grupos)
    for (const t of g.ranqueados)
      linhas.push([g.nome, `${t.posicao}º`, t.titulo, t.nome, t.coautores.join("; "), t.curso, t.disciplina, MODALIDADE[t.formato] || "", formatarNota(t.media), t.fichas, formatarNota(t.minima), formatarNota(t.maxima)]);
  const csv = "﻿" + linhas.map((l) => l.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `ranking-fichas-por-${campoGrupo.toLowerCase()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

const dataHoraBr = (d) =>
  d
    ? new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(d) ? d : `${d}Z`).toLocaleString("pt-BR", {
        timeZone: "America/Fortaleza",
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

// Bloco do topo da janela: posição no ranking, média e as notas de cada avaliador por critério.
function NotasDoTrabalho({ item, grupo, fichas }) {
  const completas = fichas.filter((f) => f.completa);
  const andamento = fichas.length - completas.length;
  const m = MEDALHAS[item.posicao - 1];
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-linea bg-[#fffbeb] p-3">
        <span
          className="grid h-11 w-11 flex-none place-items-center rounded-full font-heading text-[1rem] font-extrabold"
          style={m ? { background: m.fundo, color: m.texto } : { background: "#eef1f7", color: "#1b2236" }}
        >
          {item.posicao}º
        </span>
        <div className="min-w-0 flex-1">
          <span className="block text-[0.72rem] font-bold uppercase tracking-[0.1em] text-tinta-suave">Posição no ranking:</span>
          <strong className="block text-navy">
            {item.posicao}º lugar · {grupo}
          </strong>
        </div>
        <div className="text-right leading-tight">
          <span className="block font-heading text-[1.6rem] font-extrabold text-navy">{formatarNota(item.media)}</span>
          <span className="block text-[0.75rem] text-tinta-suave">
            {completas.length > 1 ? `média de ${completas.length} avaliadores` : "1 avaliador"} · de {NOTA_MAXIMA_FICHA}
          </span>
        </div>
      </div>

      {completas.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-linea">
          <table className="w-full min-w-[30rem] border-collapse text-[0.85rem]">
            <caption className="sr-only">Notas por critério de cada avaliador</caption>
            <thead>
              <tr className="bg-fundo/70 text-left">
                <th scope="col" className="px-3 py-2 font-bold text-tinta-suave">Critério</th>
                {completas.map((f) => (
                  <th key={f.id} scope="col" className="px-3 py-2 text-right font-bold text-navy">
                    {f.avaliador}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-linea">
              {CRITERIOS_FICHA.map((c, k) => (
                <tr key={c.titulo}>
                  <th scope="row" className="px-3 py-1.5 text-left font-medium text-tinta">
                    {k + 1}. {c.titulo}
                  </th>
                  {completas.map((f) => (
                    <td key={f.id} className="px-3 py-1.5 text-right tabular-nums text-tinta">
                      {f.notas[k] === null ? "—" : formatarNota(f.notas[k])}
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="bg-fundo/70">
                <th scope="row" className="px-3 py-2 text-left font-bold text-navy">Total</th>
                {completas.map((f) => (
                  <td key={f.id} className="px-3 py-2 text-right font-heading text-[1rem] font-extrabold tabular-nums text-navy">
                    {formatarNota(f.total)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {completas.some((f) => f.observacoes) && (
        <div className="space-y-2">
          {completas
            .filter((f) => f.observacoes)
            .map((f) => (
              <p key={f.id} className="m-0 whitespace-pre-line rounded-lg border border-linea bg-white p-3 text-[0.88rem] text-tinta">
                <strong className="block text-[0.75rem] uppercase tracking-[0.08em] text-tinta-suave">
                  Observações de {f.avaliador}:
                </strong>
                {f.observacoes}
              </p>
            ))}
        </div>
      )}
      <p className="m-0 text-[0.75rem] text-tinta-suave">
        {completas.map((f) => `${f.avaliador}: ${dataHoraBr(f.atualizado_em)}`).join(" · ")}
        {andamento > 0 ? ` · ${andamento} ficha${andamento > 1 ? "s" : ""} em andamento (fora da média)` : ""}
      </p>
    </section>
  );
}

function RankingDetalhe({ item, grupo, onFechar }) {
  const buscar = useServerFn(detalheRanking);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["ranking-detalhe", item.id],
    queryFn: () => buscar({ data: { id: item.id } }),
  });
  if (isLoading || isError || !data?.ok) {
    return (
      <Dialog open onOpenChange={(v) => !v && onFechar()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-navy">{item.titulo || "Trabalho"}</DialogTitle>
            <DialogDescription>{isLoading ? "Carregando informações do trabalho…" : data?.erro || "Não foi possível carregar o trabalho."}</DialogDescription>
          </DialogHeader>
          {isLoading && <Loader2 className="mx-auto my-4 h-6 w-6 animate-spin text-royal" aria-hidden="true" />}
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <TrabalhoDetalhes
      inscrito={data.trabalho}
      onFechar={onFechar}
      topo={<NotasDoTrabalho item={item} grupo={grupo} fichas={data.fichas} />}
    />
  );
}

export default function RankingFichas() {
  const buscar = useServerFn(rankingFichas);
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["ranking-fichas"],
    queryFn: () => buscar(),
    refetchInterval: 60000,
  });
  const [agrupar, setAgrupar] = useState("disciplina");
  const [modalidade, setModalidade] = useState("");
  const [mostrar, setMostrar] = useState("5");
  const [vendo, setVendo] = useState(null);

  const grupos = useMemo(() => {
    if (!data?.ok) return [];
    const mapa = new Map();
    for (const t of data.trabalhos) {
      if (modalidade && t.formato !== modalidade) continue;
      const nome = (agrupar === "disciplina" ? t.disciplina : agrupar === "curso" ? t.curso : MODALIDADE[t.formato]) || "Sem informação";
      const g = mapa.get(nome) || { nome, todos: [] };
      g.todos.push(t);
      mapa.set(nome, g);
    }
    const ordemDisc = (n) => {
      const i = DISCIPLINAS.indexOf(n);
      return i < 0 ? 99 : i;
    };
    return [...mapa.values()]
      .map((g) => {
        const ranqueados = comPosicao(g.todos.filter((t) => t.fichas > 0 && t.media !== null).sort(ordenar));
        return { ...g, ranqueados, semNota: g.todos.length - ranqueados.length };
      })
      .sort((a, b) =>
        agrupar === "disciplina" ? ordemDisc(a.nome) - ordemDisc(b.nome) || a.nome.localeCompare(b.nome, "pt-BR") : a.nome.localeCompare(b.nome, "pt-BR"),
      );
  }, [data, agrupar, modalidade]);

  if (isLoading) {
    return (
      <div className="grid min-h-[16rem] place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-royal" aria-label="Carregando ranking" />
      </div>
    );
  }
  if (!data?.ok) return <div className="jr-alerta jr-alerta-erro">{data?.erro || "Não foi possível carregar o ranking."}</div>;

  const totalRanqueados = grupos.reduce((s, g) => s + g.ranqueados.length, 0);
  const totalTrabalhos = grupos.reduce((s, g) => s + g.todos.length, 0);
  const rotuloGrupo = { disciplina: "Disciplina", curso: "Curso", modalidade: "Modalidade" }[agrupar];

  return (
    <div className="min-w-0 space-y-5">
      <section className="jr-card p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto] sm:items-end">
          <label>
            <span className="jr-label">Ranking por</span>
            <select className="jr-input !min-h-10" value={agrupar} onChange={(e) => setAgrupar(e.target.value)}>
              <option value="disciplina">Disciplina</option>
              <option value="curso">Curso</option>
              <option value="modalidade">Modalidade</option>
            </select>
          </label>
          <label>
            <span className="jr-label">Modalidade</span>
            <select className="jr-input !min-h-10" value={modalidade} onChange={(e) => setModalidade(e.target.value)}>
              <option value="">Todas</option>
              <option value="banner">Banner</option>
              <option value="comunicacao_oral">Comunicação Oral</option>
            </select>
          </label>
          <label>
            <span className="jr-label">Mostrar</span>
            <select className="jr-input !min-h-10" value={mostrar} onChange={(e) => setMostrar(e.target.value)}>
              <option value="3">Top 3 de cada</option>
              <option value="5">Top 5 de cada</option>
              <option value="10">Top 10 de cada</option>
              <option value="todos">Todos</option>
            </select>
          </label>
          <div className="flex gap-2">
            <button type="button" onClick={() => refetch()} className="jr-botao jr-botao-contorno !min-h-10 px-3" aria-label="Atualizar ranking">
              <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => baixarCsv(grupos, rotuloGrupo)} className="jr-botao jr-botao-contorno !min-h-10 px-3">
              <Download className="h-4 w-4" aria-hidden="true" />
              Baixar planilha
            </button>
          </div>
        </div>
        <p className="mt-3 flex items-start gap-2 text-[0.82rem] text-tinta-suave">
          <Info className="mt-0.5 h-4 w-4 flex-none text-royal" aria-hidden="true" />
          <span>
            Clique em um trabalho para ver os dados, o arquivo e as notas de cada avaliador. Nota de cada trabalho = <strong className="text-tinta">média das fichas completas</strong> (0 a {NOTA_MAXIMA_FICHA}). Médias iguais
            desempatam pela ordem alfabética do nome do apresentador (o número de avaliadores não conta). Trabalhos negados ficam fora. {totalRanqueados} de {totalTrabalhos} trabalhos já
            têm nota.
          </span>
        </p>
      </section>

      <div className="grid min-w-0 gap-5 lg:grid-cols-2">
        {grupos.map((g) => {
          const lista = mostrar === "todos" ? g.ranqueados : g.ranqueados.filter((t) => t.posicao <= Number(mostrar));
          return (
            <section key={g.nome} className="jr-card min-w-0 overflow-hidden">
              <header className="flex items-center justify-between gap-3 border-b-4 border-amarelo bg-navy px-4 py-3 text-white">
                <h2 className="m-0 flex min-w-0 items-center gap-2 font-heading text-[1.05rem] font-extrabold !text-white">
                  <Trophy className="h-5 w-5 flex-none text-amarelo" aria-hidden="true" />
                  <span className="truncate">{g.nome}</span>
                </h2>
                <span className="flex-none text-[0.78rem] text-[#c9d4f2]">
                  {g.ranqueados.length}/{g.todos.length} com nota
                </span>
              </header>
              {lista.length === 0 ? (
                <p className="m-0 px-4 py-6 text-center text-tinta-suave">Nenhum trabalho com ficha completa ainda.</p>
              ) : (
                <ol className="m-0 list-none divide-y divide-linea p-0">
                  {lista.map((t) => {
                    const m = MEDALHAS[t.posicao - 1];
                    return (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => setVendo({ item: t, grupo: g.nome })}
                          aria-label={`Ver informações de ${t.titulo || "trabalho sem título"}`}
                          className={`group flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[#eef3ff] focus-visible:bg-[#eef3ff] focus-visible:outline-none ${m ? "bg-[#fffbeb]" : ""}`}
                        >
                        <span
                          className="grid h-9 w-9 flex-none place-items-center rounded-full font-heading text-[0.9rem] font-extrabold"
                          style={m ? { background: m.fundo, color: m.texto } : { background: "#eef1f7", color: "#1b2236" }}
                          title={m ? m.nome : `${t.posicao}º lugar`}
                        >
                          {m ? <Medal className="h-4 w-4" aria-hidden="true" /> : null}
                          <span className={m ? "sr-only" : ""}>{t.posicao}º</span>
                        </span>
                        <div className="min-w-0 flex-1">
                          {m && <span className="text-[0.7rem] font-bold uppercase tracking-[0.1em] text-[#7a5a00]">{m.nome}</span>}
                          <strong className="block text-[0.9rem] leading-snug text-navy">{t.titulo || "Sem título"}</strong>
                          <span className="mt-0.5 block text-[0.78rem] text-tinta-suave">
                            {t.nome}
                            {t.coautores.length ? ` + ${t.coautores.length} coautor${t.coautores.length > 1 ? "es" : ""}` : ""}
                          </span>
                          <span className="block text-[0.75rem] text-tinta-suave">
                            {agrupar !== "curso" && `${t.curso} · `}
                            {agrupar !== "disciplina" && `${t.disciplina} · `}
                            {MODALIDADE[t.formato] || "—"}
                          </span>
                        </div>
                        <div className="flex-none text-right leading-tight">
                          <span className="block font-heading text-[1.3rem] font-extrabold text-navy">{formatarNota(t.media)}</span>
                          <span className="block text-[0.72rem] text-tinta-suave">
                            {t.fichas > 1 ? `média de ${t.fichas} avaliadores · ${formatarNota(t.minima)}–${formatarNota(t.maxima)}` : "1 avaliador"}
                          </span>
                        </div>
                        <ChevronRight className="mt-2 h-4 w-4 flex-none text-tinta-suave transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ol>
              )}
              {g.semNota > 0 && (
                <p className="m-0 flex items-center gap-1.5 border-t border-linea bg-fundo px-4 py-2 text-[0.78rem] text-tinta-suave">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  {g.semNota} trabalho{g.semNota === 1 ? "" : "s"} ainda sem ficha completa
                </p>
              )}
            </section>
          );
        })}
      </div>
      {vendo && <RankingDetalhe item={vendo.item} grupo={vendo.grupo} onFechar={() => setVendo(null)} />}
    </div>
  );
}
