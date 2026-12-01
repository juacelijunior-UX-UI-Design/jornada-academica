import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Award, Check, CheckCheck, Clock, Info, Loader2, RotateCcw, Search, ScanLine, Users, X } from "lucide-react";
import { toast } from "sonner";
import { decidirServicoMonitor, listarServicoMonitores } from "@/lib/fn-monitores";
import { CARGA_HORARIA_ORGANIZACAO } from "@/lib/perfis";

const FILTROS = [
  { id: "todos", rotulo: "Todos", Icone: Users, cor: "bg-navy text-white", anel: "ring-navy" },
  { id: "pendente", rotulo: "A validar", Icone: Clock, cor: "bg-[#fff3c4] text-[#7a5a00]", anel: "ring-[#e8b800]" },
  { id: "aprovado", rotulo: "Prestaram serviço", Icone: Check, cor: "bg-[#dff5e7] text-[#146c3a]", anel: "ring-[#1f9d55]" },
  { id: "recusado", rotulo: "Não prestaram", Icone: X, cor: "bg-[#fde3e6] text-[#a3122a]", anel: "ring-[#e40822]" },
];

const SELO = {
  pendente: { texto: "A validar", classe: "bg-[#fff3c4] text-[#7a5a00]" },
  aprovado: { texto: "Prestou serviço", classe: "bg-[#dff5e7] text-[#146c3a]" },
  recusado: { texto: "Não prestou", classe: "bg-[#fde3e6] text-[#a3122a]" },
};

const sem = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const dataHora = (iso) =>
  iso
    ? new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
    : "";
const iniciais = (nome) =>
  String(nome || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

// Validação do serviço dos monitores: quem for confirmado recebe o certificado de Organização do evento (25 h).
export default function ValidacaoMonitores() {
  const carregar = useServerFn(listarServicoMonitores);
  const decidir = useServerFn(decidirServicoMonitor);
  const { data, isLoading, refetch } = useQuery({ queryKey: ["servico-monitores"], queryFn: () => carregar() });
  const [filtro, setFiltro] = useState("pendente");
  const [busca, setBusca] = useState("");
  const [salvando, setSalvando] = useState(null);
  const [selecionados, setSelecionados] = useState(() => new Set());

  const monitores = data?.monitores || [];
  const contagem = useMemo(() => {
    const c = { todos: monitores.length, pendente: 0, aprovado: 0, recusado: 0 };
    for (const m of monitores) c[m.servico] += 1;
    return c;
  }, [monitores]);

  const visiveis = useMemo(() => {
    const q = sem(busca.trim());
    return monitores.filter(
      (m) =>
        (filtro === "todos" || m.servico === filtro) &&
        (!q || sem(`${m.nome} ${m.email} ${m.curso} ${m.matricula}`).includes(q)),
    );
  }, [monitores, filtro, busca]);

  async function aplicar(ids, decisao) {
    if (!ids.length) return;
    setSalvando(ids.length > 1 ? "lote" : ids[0]);
    try {
      const res = await decidir({ data: { ids, decisao } });
      if (!res?.ok) {
        toast.error(res?.erro || "Não foi possível salvar.");
        return;
      }
      const msg = {
        aprovado: ids.length > 1 ? `${res.alterados} monitores confirmados.` : "Serviço confirmado.",
        recusado: "Marcado como não prestou serviço.",
        pendente: "Validação desfeita.",
      }[decisao];
      toast.success(msg);
      setSelecionados(new Set());
      await refetch();
    } catch {
      toast.error("Não foi possível salvar. Verifique a internet e tente de novo.");
    } finally {
      setSalvando(null);
    }
  }

  if (isLoading) {
    return (
      <p className="jr-card flex items-center gap-3 p-5 text-tinta-suave">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Carregando monitores...
      </p>
    );
  }
  if (data && !data.ok) {
    return <div className="jr-alerta jr-alerta-erro">{data.erro}</div>;
  }

  const pendentesVisiveis = visiveis.filter((m) => m.servico === "pendente").map((m) => m.id);
  const todosMarcados = pendentesVisiveis.length > 0 && pendentesVisiveis.every((id) => selecionados.has(id));
  const alternar = (id) =>
    setSelecionados((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  return (
    <div className="space-y-5">
      <h2 className="flex items-center gap-2 font-heading text-[1.15rem] font-extrabold text-navy">
        <Award className="h-5 w-5 text-royal" aria-hidden="true" />
        Serviço prestado no evento
      </h2>
      <div className="flex items-start gap-3 rounded-xl border border-[#b7c8f0] bg-[#e9effc] px-4 py-3.5 text-[0.93rem] text-tinta">
        <Award className="mt-0.5 h-5 w-5 flex-none text-royal" aria-hidden="true" />
        <p className="m-0">
          Confirme quais monitores <strong>realmente prestaram serviço</strong> no evento. Quem for confirmado recebe o
          certificado de <strong>Organização do evento ({CARGA_HORARIA_ORGANIZACAO} horas)</strong>, na página Certificado do site,
          quando os certificados forem liberados. A coluna de presenças mostra quantos check-ins cada monitor registrou.
        </p>
      </div>

      {/* Resumo / filtros */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {FILTROS.map(({ id, rotulo, Icone, cor, anel }) => (
          <button
            key={id}
            type="button"
            onClick={() => setFiltro(id)}
            aria-pressed={filtro === id}
            className={`jr-card flex items-center gap-3 p-4 text-left transition hover:-translate-y-0.5 ${
              filtro === id ? `ring-2 ${anel}` : ""
            }`}
          >
            <span className={`grid h-11 w-11 flex-none place-items-center rounded-xl ${cor}`}>
              <Icone className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block font-heading text-[1.6rem] font-extrabold leading-none text-navy">{contagem[id]}</span>
              <span className="mt-1 block text-[0.85rem] font-semibold text-tinta-suave">{rotulo}</span>
            </span>
          </button>
        ))}
      </div>

      {/* Barra de ferramentas */}
      <div className="jr-card flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-tinta-suave" aria-hidden="true" />
          <input
            type="search"
            className="jr-input pl-11"
            placeholder="Buscar por nome, curso, matrícula ou e-mail"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>
        {pendentesVisiveis.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-linea px-3 text-[0.9rem] font-semibold text-tinta">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#0040ce]"
                checked={todosMarcados}
                onChange={() => setSelecionados(todosMarcados ? new Set() : new Set(pendentesVisiveis))}
              />
              Selecionar a validar ({pendentesVisiveis.length})
            </label>
            <button
              type="button"
              disabled={!selecionados.size || salvando}
              onClick={() => aplicar([...selecionados], "aprovado")}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#1f9d55] px-4 text-[0.92rem] font-semibold text-white transition hover:bg-[#178246] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {salvando === "lote" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCheck className="h-4 w-4" />}
              Confirmar selecionados{selecionados.size ? ` (${selecionados.size})` : ""}
            </button>
          </div>
        )}
      </div>

      {/* Lista */}
      {visiveis.length === 0 ? (
        <div className="jr-card flex items-center gap-3 p-6 text-tinta-suave">
          <Info className="h-5 w-5 flex-none" aria-hidden="true" />
          {busca ? "Nenhum monitor encontrado com essa busca." : "Nenhum monitor nesta situação."}
        </div>
      ) : (
        <ul className="grid gap-3 xl:grid-cols-2">
          {visiveis.map((m) => {
            const selo = SELO[m.servico];
            const ocupado = salvando === m.id || salvando === "lote";
            return (
              <li key={m.id} className="jr-card flex min-w-0 flex-col gap-3 p-4">
                <div className="flex items-start gap-3">
                  {m.servico === "pendente" ? (
                    <input
                      type="checkbox"
                      aria-label={`Selecionar ${m.nome}`}
                      className="mt-3 h-4 w-4 flex-none accent-[#0040ce]"
                      checked={selecionados.has(m.id)}
                      onChange={() => alternar(m.id)}
                    />
                  ) : null}
                  <span className="grid h-11 w-11 flex-none place-items-center rounded-full bg-navy font-heading text-[0.9rem] font-extrabold text-amarelo">
                    {iniciais(m.nome)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <strong className="font-heading text-[1rem] leading-snug text-navy">{m.nome}</strong>
                      <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[0.74rem] font-bold ${selo.classe}`}>{selo.texto}</span>
                    </div>
                  </div>
                  <span
                    className={`inline-flex flex-none items-center gap-1 rounded-lg px-2 py-1 text-[0.8rem] font-bold ${
                      m.presencas_registradas ? "bg-[#e9effc] text-royal" : "bg-fundo text-tinta-suave"
                    }`}
                    title="Presenças (check-ins) registradas por este monitor"
                  >
                    <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
                    {m.presencas_registradas}
                  </span>
                </div>

                {/* Dados na largura toda do cartão: curso, matrícula e e-mail inteiro numa linha só. */}
                <div className="space-y-0.5 text-[0.84rem] text-tinta-suave">
                  <p className="m-0">
                    <span className="font-semibold text-navy">Curso:</span> {m.curso || "não informado"}
                  </p>
                  <p className="m-0">
                    <span className="font-semibold text-navy">Matrícula:</span> {m.matricula || "não informada"}
                  </p>
                  <p className="m-0 truncate" title={m.email}>
                    <span className="font-semibold text-navy">E-mail:</span> {m.email}
                  </p>
                </div>

                {/* Ações em blocos alinhados, como nos cartões de inscrições:
                    a situação em cima e os botões ocupando a linha inteira. */}
                <div className="border-t border-linea pt-3">
                  <p className="m-0 mb-2 text-[0.8rem] text-tinta-suave">
                    {m.servico === "pendente"
                      ? `${m.presencas_registradas} presença(s) registrada(s)`
                      : `${m.servico === "aprovado" ? "Confirmado" : "Marcado"} por ${m.servico_por || "—"}${m.servico_em ? ` em ${dataHora(m.servico_em)}` : ""}`}
                  </p>
                  {m.servico === "pendente" ? (
                    <div className="grid grid-cols-2 gap-2 [&>button]:w-full [&>button]:justify-center [&>button]:whitespace-nowrap [&>button]:px-2 [&>button]:text-[0.86rem]">
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => aplicar([m.id], "aprovado")}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#1f9d55] font-semibold text-white hover:bg-[#178246] disabled:opacity-50"
                      >
                        {salvando === m.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                        Prestou serviço
                      </button>
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => aplicar([m.id], "recusado")}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border-2 border-[#e40822] font-semibold text-[#c10a20] hover:bg-[#fde3e6] disabled:opacity-50"
                      >
                        <X className="h-4 w-4" />
                        Não prestou
                      </button>
                    </div>
                  ) : (
                    <div className="grid [&>button]:w-full [&>button]:justify-center">
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => aplicar([m.id], "pendente")}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-linea px-3 text-[0.86rem] font-semibold text-tinta hover:bg-fundo disabled:opacity-50"
                      >
                        {salvando === m.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                        Desfazer
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}