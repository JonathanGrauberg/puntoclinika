import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { PageTitle } from "@/components/app-shell/page-title-context";
import { requireSessionWithModules } from "@/lib/session";
import { permisosDe } from "@/lib/permissions";
import { obtenerFicha } from "@/lib/actions/personal";
import { FichaPersonalForm } from "@/components/configuracion/ficha-personal-form";

export default async function FichaPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; userId?: string; profesionalId?: string }>;
}) {
  const session = await requireSessionWithModules();
  const permisos = permisosDe(session.rol);
  if (!permisos.verPersonal) redirect("/dashboard");
  const params = await searchParams;

  const ficha = await obtenerFicha(params);
  if (!ficha) notFound();

  const titulo = ficha.id || ficha.userId || ficha.profesionalId ? `${ficha.apellido}, ${ficha.nombre}` : "Nueva persona";

  return (
    <>
      <PageTitle title="Ficha del personal" />
      <Link
        href="/configuracion/personal"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" />
        Personal
      </Link>
      <h2 className="mb-4 text-lg font-bold text-foreground">{titulo}</h2>
      <FichaPersonalForm key={ficha.id ?? "nueva"} inicial={ficha} puedeEditar={permisos.gestionarConfiguracion} />
    </>
  );
}
