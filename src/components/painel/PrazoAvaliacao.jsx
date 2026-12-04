import { useEffect, useState } from "react";
import { CalendarClock, Hourglass, Lock } from "lucide-react";
import { PRAZO_AVALIACAO } from "@/lib/evento";

const [ANO, MES, DIA] = PRAZO_AVALIACAO.split("-").map(Number);
const PRAZO_BR = `${String(DIA).padStart(2, "0")}/${String(MES).padStart(2, "0")}/${ANO}`;

// Dias de calendário (horário de Brasília) entre hoje e o prazo: 3, 2, 1, 0 (último dia) ou negativo (encerrado).
function diasRestantes() {
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const [a, m, d] = hoje.split("-").map(Number);
  return Math.round((Date.UTC(ANO, MES - 1, DIA) - Date.UTC(a, m - 1, d)) / 86400000);
}

// Contador para os professores: quantos dias faltam para terminar a avaliação dos trabalhos.
export default function PrazoAvaliacao({ aguardando = 0 }) {
  const [dias, setDias] = useState(diasRestantes);
  useEffect(() => {
    const t = setInterval(() => setDias(diasRestantes()), 60 * 1000);
    return () => clearInterval(t);
  }, []);

  const encerrado = dias < 0;
  const ultimo = dias === 0;
  const tom = encerrado
    ? "border-[#c9d1e4] bg-[#eef1f8]"
    : ultimo || dias === 1
      ? "border-[#e40822] bg-[#fdecee]"
      : "border-amarelo bg-[#fff8db]";
  const Icone = encerrado ? Lock : ultimo ? Hourglass : CalendarClock;

  return (
    <section
      role="status"
      aria-label="Prazo para avaliar os trabalhos"
      className={`flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border-2 px-4 py-4 sm:px-5 ${tom}`}
    >
      <div
        className={`grid h-[4.5rem] w-[4.5rem] flex-none place-items-center rounded-2xl text-center shadow-sm ${
          encerrado ? "bg-[#5b6480] text-white" : ultimo || dias === 1 ? "bg-[#e40822] text-white" : "bg-navy text-amarelo"
        }`}
      >
        {encerrado || ultimo ? (
          <Icone className="h-8 w-8" aria-hidden="true" />
        ) : (
          <span className="leading-none">
            <span className="block font-heading text-[2.1rem] font-extrabold">{dias}</span>
            <span className="block text-[0.7rem] font-bold uppercase tracking-wide">{dias === 1 ? "dia" : "dias"}</span>
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <strong className="block font-heading text-[1.2rem] font-extrabold leading-snug text-navy sm:text-[1.3rem]">
          {encerrado
            ? "Prazo de avaliação encerrado"
            : ultimo
              ? "Último dia para avaliar os trabalhos!"
              : `${dias === 1 ? "Falta 1 dia" : `Faltam ${dias} dias`} para avaliar os trabalhos`}
        </strong>
        <p className="m-0 mt-1 text-[0.95rem] text-tinta">
          {encerrado ? (
            <>A avaliação terminou em <strong>{PRAZO_BR}</strong>.</>
          ) : (
            <>
              Prazo final: <strong>{PRAZO_BR}</strong>, até as <strong>23:59</strong>.
              {aguardando > 0 && (
                <>
                  {" "}
                  Ainda há <strong>{aguardando.toLocaleString("pt-BR")}</strong> trabalho(s) aguardando avaliação.
                </>
              )}
            </>
          )}
        </p>
      </div>
    </section>
  );
}
