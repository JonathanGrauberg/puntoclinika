"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Copy } from "lucide-react";
import { sileo } from "sileo";
import type { TipoCentro } from "@prisma/client";
import { crearCentro, type CentroCreado, type PlanVista } from "@/lib/actions/dueno";
import { ETIQUETA_TIPO, formatoPrecio } from "@/lib/cuentas-estado";

const input =
  "h-12 w-full rounded-xl border border-border bg-background px-3 text-base text-foreground outline-none focus:border-foreground";

export function CrearCentroForm({ planes }: { planes: PlanVista[] }) {
  const [pending, start] = useTransition();
  const [nombreCentro, setNombreCentro] = useState("");
  const [tipo, setTipo] = useState<"MEDICO" | "ODONTOLOGIA">("MEDICO");
  const [adminNombre, setAdminNombre] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [planId, setPlanId] = useState("");
  const [diasPrueba, setDiasPrueba] = useState("0");
  const [error, setError] = useState<string>();
  const [creado, setCreado] = useState<Extract<CentroCreado, { ok: true }> | null>(null);

  const planesDelTipo = planes.filter((p) => p.activo && p.tipo === (tipo as TipoCentro));

  function crear() {
    setError(undefined);
    start(async () => {
      const r = await crearCentro({
        nombreCentro,
        tipo,
        adminNombre,
        adminEmail,
        planId: planId || undefined,
        diasPrueba: Number(diasPrueba) || 0,
      });
      if ("error" in r) return setError(r.error);
      setCreado(r);
    });
  }

  function mensaje(c: Extract<CentroCreado, { ok: true }>) {
    return `Hola ${c.adminNombre.split(" ")[0]}! Ya está listo ${c.nombreCentro} en .clinika.\nIngresá en: ${window.location.origin}/login\nEmail: ${c.email}\nClave: ${c.clave}\nCuando entres, cambiá la clave desde tu perfil.`;
  }

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      sileo.success({ title: "Copiado" });
    } catch {
      sileo.error({ title: "No se pudo copiar. Seleccionalo y copialo a mano." });
    }
  }

  if (creado) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-4 rounded-2xl border border-primary/40 bg-primary/5 p-5">
        <h2 className="text-xl font-bold text-foreground">{creado.nombreCentro} está creado</h2>
        <p className="text-sm text-foreground">
          Estos son los datos de {creado.adminNombre} para entrar. <b>La clave no se vuelve a mostrar</b>: copiala ahora.
        </p>
        <div className="rounded-xl bg-background px-4 py-3 font-mono text-base text-foreground">
          <div>{creado.email}</div>
          <div className="text-xl font-bold">{creado.clave}</div>
        </div>
        <button
          type="button"
          onClick={() => copiar(mensaje(creado))}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary text-base font-semibold text-primary-foreground"
        >
          <Copy className="h-5 w-5" />
          Copiar mensaje con los datos
        </button>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/dueno/cuentas/${creado.tenantId}`}
            className="flex h-11 items-center rounded-xl border border-border px-4 text-base font-semibold text-foreground hover:bg-muted"
          >
            Ver la cuenta
          </Link>
          <button
            type="button"
            onClick={() => {
              setCreado(null);
              setNombreCentro("");
              setAdminNombre("");
              setAdminEmail("");
            }}
            className="h-11 rounded-xl border border-border px-4 text-base font-semibold text-foreground hover:bg-muted"
          >
            Crear otro centro
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4 rounded-2xl border border-border bg-card p-5">
      <label className="flex flex-col gap-1 text-sm font-semibold text-foreground">
        Nombre del centro
        <input className={input} value={nombreCentro} onChange={(e) => setNombreCentro(e.target.value)} placeholder="Ej: Imagen Grupo Médico" autoFocus />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold text-foreground">
        Tipo
        <select
          className={input}
          value={tipo}
          onChange={(e) => {
            setTipo(e.target.value as "MEDICO" | "ODONTOLOGIA");
            setPlanId("");
          }}
        >
          <option value="MEDICO">{ETIQUETA_TIPO.MEDICO}</option>
          <option value="ODONTOLOGIA">{ETIQUETA_TIPO.ODONTOLOGIA}</option>
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-semibold text-foreground">
          Quién lo administra
          <input className={input} value={adminNombre} onChange={(e) => setAdminNombre(e.target.value)} placeholder="Nombre y apellido" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-foreground">
          Su email
          <input className={input} type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="nombre@correo.com" />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm font-semibold text-foreground">
        Plan
        <select className={input} value={planId} onChange={(e) => setPlanId(e.target.value)}>
          <option value="">Módulos básicos del rubro (sin plan)</option>
          {planesDelTipo.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre} — {formatoPrecio(p.precioMensual)}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold text-foreground">
        Días de prueba gratis (0 = sin prueba)
        <input className={input} inputMode="numeric" value={diasPrueba} onChange={(e) => setDiasPrueba(e.target.value.replace(/\D/g, ""))} />
      </label>
      <p className="text-xs text-muted-foreground">
        Se crea el centro con su administrador y una clave al azar que ves una sola vez. Después los médicos y las secretarias los carga
        el administrador desde Configuración → Usuarios.
      </p>
      {error && <p className="text-sm font-semibold text-destructive">{error}</p>}
      <button
        type="button"
        onClick={crear}
        disabled={pending || !nombreCentro.trim() || !adminNombre.trim() || !adminEmail.trim()}
        className="h-14 rounded-2xl bg-primary text-lg font-bold text-primary-foreground disabled:opacity-50"
      >
        {pending ? "Creando..." : "Crear centro"}
      </button>
    </div>
  );
}
