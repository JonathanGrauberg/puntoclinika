import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageTitle } from "@/components/app-shell/page-title-context";
import { requireSessionWithModules } from "@/lib/session";
import { permisosDe } from "@/lib/permissions";
import { obtenerPractica } from "@/lib/actions/practicas";
import { PreparacionForm } from "@/components/configuracion/preparacion-form";

export default async function PreparacionPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSessionWithModules();
  if (!permisosDe(session.rol).gestionarConfiguracion) {
    redirect("/dashboard");
  }
  const { id } = await params;
  const practica = await obtenerPractica(id);
  if (!practica) notFound();

  return (
    <>
      <PageTitle title={practica.nombre} />
      <Link href="/configuracion/practicas" className="mb-3 inline-block text-sm text-muted-foreground hover:underline">
        ← Volver a prácticas
      </Link>
      <PreparacionForm
        practicaId={practica.id}
        preparacion={practica.preparacion ?? ""}
        otrosNombres={practica.otrosNombres ?? []}
        requierePedidoMedico={practica.requierePedidoMedico}
      />
    </>
  );
}
