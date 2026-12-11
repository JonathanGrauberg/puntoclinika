import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { CuentasLista } from "@/components/dueno/cuentas-lista";
import { listarCuentas } from "@/lib/actions/dueno";

export default async function DuenoPage() {
  const cuentas = await listarCuentas();
  if (!cuentas) notFound();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-foreground">Cuentas</h1>
        <Link
          href="/dueno/centros/nuevo"
          className="flex h-12 items-center gap-2 rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground hover:opacity-90"
        >
          <Plus className="h-5 w-5" />
          Crear centro
        </Link>
      </div>
      <CuentasLista cuentas={cuentas} ahoraMs={Date.now()} />
    </div>
  );
}
