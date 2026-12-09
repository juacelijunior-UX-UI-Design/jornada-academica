import { HelpCircle, Keyboard, ListChecks, QrCode, ScanLine } from "lucide-react";

const utc = (d) => (/[zZ]|[+-]\d\d:?\d\d$/.test(d) ? d : `${d}Z`);
const FUSO = "America/Fortaleza";

export const formatarDia = (d) =>
  new Date(utc(d)).toLocaleDateString("pt-BR", { timeZone: FUSO });
export const formatarHora = (d) =>
  new Date(utc(d)).toLocaleTimeString("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit", second: "2-digit" });

// Como a presença foi registrada.
const METODOS = {
  qr: { rotulo: "QR Code", Icone: QrCode, classe: "bg-[#e3f5ea] text-[#146c3a]" },
  cpf: { rotulo: "CPF digitado", Icone: Keyboard, classe: "bg-[#eef3ff] text-royal" },
  chamada: { rotulo: "Chamada (lista)", Icone: ListChecks, classe: "bg-[#fff4cc] text-[#7a5a00]" },
  // Registros feitos no Check-in antes de o tipo ser gravado: foi QR ou CPF, sem como separar.
  checkin: { rotulo: "Check-in (QR ou CPF)", Icone: ScanLine, classe: "bg-[#e8f0fb] text-[#1f4f8a]" },
  "": { rotulo: "Não identificado", Icone: HelpCircle, classe: "bg-[#eef1f7] text-tinta-suave" },
};
const metodoDe = (m) => METODOS[m] || METODOS[""];

function SeloMetodo({ metodo }) {
  const { rotulo, Icone, classe } = metodoDe(metodo);
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[0.8rem] font-bold ${classe}`}>
      <Icone className="h-3.5 w-3.5" aria-hidden="true" />
      {rotulo}
    </span>
  );
}

export default function ListaCheckins({ registros }) {
  if (!registros.length) {
    return <p className="jr-legenda">Nenhuma presença registrada nesta atividade ainda.</p>;
  }
  const contagem = {};
  for (const r of registros) contagem[r.metodo || ""] = (contagem[r.metodo || ""] || 0) + 1;
  return (
    <div className="space-y-2">
    <div className="flex flex-wrap items-center gap-2" aria-label="Presenças por tipo de registro">
      {["qr", "cpf", "checkin", "chamada", ""]
        .filter((m) => contagem[m])
        .map((m) => (
          <span key={m || "nd"} className="inline-flex items-center gap-1.5">
            <SeloMetodo metodo={m} />
            <strong className="text-[0.85rem] text-navy">{contagem[m]}</strong>
          </span>
        ))}
    </div>
    <div className="overflow-x-auto rounded-lg border border-linea bg-white">
      <table className="w-full min-w-[40rem] text-left text-[0.95rem]">
        <thead className="border-b-[3px] border-amarelo bg-navy text-[0.8rem] font-bold uppercase tracking-wide text-white">
          <tr>
            <th className="px-3 py-2.5">Participante</th>
            <th className="px-3 py-2.5">Dia</th>
            <th className="px-3 py-2.5">Horário</th>
            <th className="px-3 py-2.5">Tipo de presença</th>
            <th className="px-3 py-2.5">Registrado por</th>
          </tr>
        </thead>
        <tbody>
          {registros.map((r) => (
            <tr key={r.id} className="border-t border-linea">
              <td className="px-3 py-2">
                <span className="block font-semibold">{r.nome}</span>
                {r.categoria && <span className="block text-[0.78rem] text-tinta-suave">{r.categoria}</span>}
              </td>
              <td className="px-3 py-2">{formatarDia(r.hora)}</td>
              <td className="px-3 py-2">{formatarHora(r.hora)}</td>
              <td className="px-3 py-2">
                <SeloMetodo metodo={r.metodo} />
              </td>
              <td className="px-3 py-2 text-tinta-suave">{r.registrado_por}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </div>
  );
}