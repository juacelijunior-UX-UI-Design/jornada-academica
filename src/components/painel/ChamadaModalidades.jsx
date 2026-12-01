import { Layers, Send, Ticket, Users } from "lucide-react";

// Modalidades de inscrição da chamada, cada uma em um cartão com ícone e quantidade.
const MODALIDADES = [
  { id: "", curto: "Todos", longo: "Todas as inscrições", Icone: Users, cor: "bg-navy text-amarelo" },
  { id: "submissao", curto: "Com trabalho", longo: "Submeteram trabalho", Icone: Send, cor: "bg-[#eef0ff] text-[#3b2fb0]" },
  { id: "participante", curto: "Participantes", longo: "Participantes (ouvintes)", Icone: Ticket, cor: "bg-[#fdf0f7] text-[#9d174d]" },
];

export default function ChamadaModalidades({ tipo, onMudar, contagem }) {
  return (
    <section className="jr-card p-4" aria-labelledby="titulo-modalidades">
      <h2 id="titulo-modalidades" className="mb-3 flex items-center gap-2 font-heading text-[0.95rem] font-extrabold text-navy">
        <Layers className="h-4 w-4 text-royal" aria-hidden="true" />
        Modalidades de inscrição
      </h2>
      <div role="group" aria-label="Filtrar por modalidade de inscrição" className="grid grid-cols-3 gap-2 sm:gap-3">
        {MODALIDADES.map(({ id, curto, longo, Icone, cor }) => {
          const ativo = tipo === id;
          const total = contagem[id] ?? 0;
          return (
            <button
              key={id || "todos"}
              type="button"
              aria-pressed={ativo}
              aria-label={`${longo} (${total})`}
              onClick={() => onMudar(id)}
              className={`flex flex-col items-center gap-1.5 rounded-xl border-[1.5px] px-2 py-3 text-center transition ${
                ativo
                  ? "border-navy bg-[#f2f6ff] ring-2 ring-navy/25"
                  : "border-linea bg-white hover:border-[#b9c3dd] hover:bg-fundo/60"
              }`}
            >
              <span className={`grid h-10 w-10 place-items-center rounded-full ${cor}`}>
                <Icone className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="font-heading text-[1.25rem] font-extrabold leading-none text-navy">{total}</span>
              <span className={`text-[0.74rem] font-semibold leading-tight ${ativo ? "text-navy" : "text-tinta-suave"}`}>
                {curto}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}