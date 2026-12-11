import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CrearCentroForm } from "@/components/dueno/crear-centro-form";
import { obtenerCatalogoDueno } from "@/lib/actions/dueno";

export default async function NuevoCentroPage() {
  const catalogo = await obtenerCatalogoDueno();
  if (!catalogo) notFound();

  return (
    <div className="flex flex-col gap-4">
      <Link href="/dueno" className="flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />
        Cuentas
      </Link>
      <h1 className="text-2xl font-bold text-foreground">Crear un centro</h1>
      <CrearCentroForm planes={catalogo.planes} />
    </div>
  );
}
