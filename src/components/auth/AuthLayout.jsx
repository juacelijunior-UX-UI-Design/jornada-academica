import { Link } from "@tanstack/react-router";
import { Image } from "@/components/ui/image";
import { LOGO_JORNADA, LOGO_UNINASSAU } from "@/lib/evento";

// Tela cheia das páginas de acesso (entrar, cadastro, senha), com a identidade da Jornada.
export function AuthLayout({ icon: Icon, title, subtitle, footer, children }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-fundo px-4 py-6 text-foreground sm:px-6 sm:py-10">
      <div className="w-full max-w-md">
        <Link
          to="/"
          className="mx-auto mb-5 flex w-fit items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 shadow-[0_2px_10px_rgba(1,28,99,0.08)] sm:mb-6 sm:gap-3 sm:px-3"
          aria-label="Voltar ao site da VI Jornada Acadêmica"
        >
          <Image src={LOGO_UNINASSAU} alt="UNINASSAU Teresina" fittingType="fit" className="h-6 w-auto sm:h-7" />
          <span aria-hidden="true" className="h-6 w-px bg-linea sm:h-7" />
          <Image src={LOGO_JORNADA} alt="Logo da VI Jornada Acadêmica" fittingType="fit" className="h-6 w-auto sm:h-7" />
        </Link>
        <div className="mb-5 text-center sm:mb-6">
          <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-navy shadow-[0_4px_12px_rgba(1,28,99,0.2)] sm:mb-4 sm:h-14 sm:w-14">
            <Icon className="h-6 w-6 text-amarelo sm:h-7 sm:w-7" aria-hidden="true" />
          </div>
          <h1 className="font-heading text-[1.7rem] font-extrabold tracking-tight text-navy sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1.5 text-[0.95rem] text-tinta-suave sm:mt-2 sm:text-base">{subtitle}</p>}
        </div>
        <div className="rounded-2xl border border-linea border-t-4 border-t-amarelo bg-card p-5 text-card-foreground shadow-[0_2px_12px_rgba(1,28,99,0.08)] sm:p-8">
          {children}
        </div>
        {footer && <p className="mt-5 text-center text-sm text-tinta-suave sm:mt-6">{footer}</p>}
      </div>
    </div>
  );
}