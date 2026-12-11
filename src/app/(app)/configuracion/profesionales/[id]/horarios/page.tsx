import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { PageTitle } from "@/components/app-shell/page-title-context";
import { requireSessionWithModules } from "@/lib/session";
import { permisosDe } from "@/lib/permissions";
import { listarProfesionales } from "@/lib/actions/profesionales";
import { listarConsultorios } from "@/lib/actions/consultorios";
import { listarPracticas } from "@/lib/actions/practicas";
import { listarHorarios } from "@/lib/actions/horarios";
import { HorariosEditor } from "@/components/configuracion/horarios-editor";

export default async function HorariosProfesionalPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSessionWithModules();
  if (!permisosDe(session.rol).gestionarConfiguracion) redirect("/dashboard");
  const { id } = await params;

  const [profesionales, consultorios, practicas, horarios] = await Promise.all([
    listarProfesionales(),
    listarConsultorios(true),
    listarPracticas(true),
    listarHorarios(id),
  ]);
  const prof = profesionales.find((p) => p.id === id);
  if (!prof) notFound();

  return (
    <>
      <PageTitle title="Horarios de atención" />
      <Link
        href="/configuracion/profesionales"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" />
        Profesionales
      </Link>
      <h2 className="mb-1 text-lg font-bold text-foreground">
        {prof.apellido}, {prof.nombre}
      </h2>
      <p className="mb-4 text-sm text-muted-foreground">
        Cargá los días y horas en que atiende, y en qué consultorio. La agenda de la secretaria pinta de verde
        lo que está libre, de amarillo lo ocupado y de rojo cuando no atiende.
      </p>
      <HorariosEditor
        profesionalId={id}
        inicial={horarios}
        consultorios={consultorios.map((c) => ({ id: c.id, nombre: c.nombre }))}
        practicas={practicas.map((p) => ({ id: p.id, nombre: p.nombre }))}
      />
    </>
  );
}
