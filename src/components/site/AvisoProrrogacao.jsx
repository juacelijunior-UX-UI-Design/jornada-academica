import { Lock, Megaphone } from "lucide-react";

// Prazos (horário de Brasília).
const FIM_SUBMISSAO = "2026-12-03T00:00:00-03:00"; // 02/12/2026, 23:59
const FIM_PARTICIPACAO = "2026-12-11T00:00:00-03:00"; // 10/12/2026, 23:59

// Aviso da situação das inscrições. Muda sozinho:
// 1) prorrogadas (até 02/12) -> 2) trabalhos encerrados, participantes abertos (até 10/12, 23:59) -> 3) tudo encerrado.
// `escuro` para fundo azul (hero), padrão para fundo claro.
export default function AvisoProrrogacao({ escuro = false, className = "" }) {
  const agora = Date.now();
  const submissaoAberta = agora < new Date(FIM_SUBMISSAO).getTime();
  const participacaoAberta = agora < new Date(FIM_PARTICIPACAO).getTime();

  const encerrado = !submissaoAberta;
  const titulo = submissaoAberta
    ? "Inscrições prorrogadas!"
    : participacaoAberta
      ? "Inscrições de trabalhos encerradas"
      : "Inscrições encerradas";
  const linhas = submissaoAberta
    ? [
        ["Submissão de trabalhos", "até 02/12/2026, às 23:59"],
        ["Participantes (ouvintes)", "até 10/12/2026, às 23:59"],
      ]
    : participacaoAberta
      ? [
          ["Submissão de trabalhos", "encerrada em 02/12/2026, às 23:59"],
          ["Participantes (ouvintes)", "inscrições abertas até 10/12/2026, às 23:59"],
        ]
      : [["Obrigado a todos que se inscreveram", "nos vemos na Jornada, em 09 e 10/12/2026!"]];

  const Icone = encerrado ? Lock : Megaphone;
  const fundo = encerrado
    ? escuro
      ? "border-white/40 bg-white/10 text-white"
      : "border-[#e40822] bg-[#fdecee] text-tinta"
    : escuro
      ? "border-amarelo bg-amarelo/10 text-white"
      : "border-amarelo bg-[#fff8db] text-tinta";
  const bolinha = encerrado ? "bg-[#e40822] text-white" : "bg-amarelo text-navy";
  const corTitulo = escuro ? (encerrado ? "text-white" : "text-amarelo") : encerrado ? "text-[#b5081c]" : "text-navy";

  return (
    <div role="status" className={`flex items-start gap-3 rounded-xl border-2 px-4 py-3.5 ${fundo} ${className}`}>
      <span className={`grid h-10 w-10 flex-none place-items-center rounded-full ${bolinha}`}>
        <Icone className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <strong className={`block font-heading text-[1.05rem] font-extrabold ${corTitulo}`}>{titulo}</strong>
        <ul className="m-0 mt-1 list-none space-y-0.5 p-0 text-[0.94rem] leading-snug">
          {linhas.map(([rotulo, texto]) => (
            <li key={rotulo}>
              {rotulo}: <strong className={escuro ? "text-white" : "text-navy"}>{texto}</strong>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
