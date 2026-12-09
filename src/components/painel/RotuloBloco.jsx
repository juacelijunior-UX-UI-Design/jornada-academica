// Rótulo discreto que separa os blocos de uma página do painel.
export default function RotuloBloco({ children, className = "" }) {
  return (
    <h2
      className={`mb-2.5 flex items-center gap-2 font-heading text-[0.78rem] font-extrabold uppercase tracking-[0.1em] text-tinta-suave ${className}`}
    >
      <span aria-hidden="true" className="h-3 w-1 flex-none rounded-full bg-amarelo" />
      {children}
    </h2>
  );
}