"use client";

import { useRef, useState, useTransition } from "react";
import { Copy, Dices } from "lucide-react";
import { sileo } from "sileo";
import { crearUsuario } from "@/lib/actions/usuarios";
import { generarClave } from "@/lib/claves";

const inputClass =
  "h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-foreground";

function roles(etiquetaProfesional: string) {
  return [
    { value: "ADMIN", label: "Administrador — acceso total" },
    { value: "SECRETARIA", label: "Secretaría — pacientes y turnos" },
    { value: "MEDICO", label: `${etiquetaProfesional} — su propia agenda` },
    { value: "AUDITOR", label: "Auditor — solo lectura" },
  ];
}

interface Credencial {
  nombre: string;
  email: string;
  clave: string;
}

export function UsuarioQuickForm({
  profesionalesSinUsuario,
  etiquetaProfesional = "Médico",
}: {
  profesionalesSinUsuario: { id: string; nombre: string; apellido: string }[];
  etiquetaProfesional?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [rol, setRol] = useState("SECRETARIA");
  const [profesionalId, setProfesionalId] = useState("__nuevo__");
  const [clave, setClave] = useState("");
  const [credencial, setCredencial] = useState<Credencial | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function handleSubmit(formData: FormData) {
    const nombre = String(formData.get("nombre") ?? "");
    const email = String(formData.get("email") ?? "");
    const claveUsada = clave;
    startTransition(async () => {
      const result = await crearUsuario(formData);
      if (result?.error) {
        setError(result.error);
      } else {
        setError(undefined);
        formRef.current?.reset();
        setRol("SECRETARIA");
        setProfesionalId("__nuevo__");
        setClave("");
        // La clave no se puede volver a ver después: se deja a mano para pasarla.
        setCredencial(claveUsada && !result?.existente ? { nombre, email, clave: claveUsada } : null);
        sileo.success({
          title: result?.existente ? "Ya tenía cuenta: se le dio acceso con su misma clave" : "Usuario agregado",
        });
      }
    });
  }

  function textoParaPasar(c: Credencial) {
    const url = typeof window !== "undefined" ? window.location.origin : "";
    return `Hola ${c.nombre.split(" ")[0]}! Tus datos para entrar a .clinika:\nIngresá en: ${url}/login\nEmail: ${c.email}\nClave: ${c.clave}\nCuando entres, cambiala desde tu perfil.`;
  }

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      sileo.success({ title: "Copiado" });
    } catch {
      sileo.error({ title: "No se pudo copiar. Seleccionalo y copialo a mano." });
    }
  }

  return (
    <>
      {credencial && (
        <div className="mb-4 flex flex-col gap-3 rounded-md border border-primary/40 bg-primary/5 p-4">
          <p className="text-sm font-semibold text-foreground">
            Datos de {credencial.nombre} para entrar. Pasáselos ahora: la clave no se vuelve a mostrar.
          </p>
          <div className="rounded-md bg-background px-3 py-2 font-mono text-sm text-foreground">
            <div>{credencial.email}</div>
            <div className="text-base font-bold">{credencial.clave}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => copiar(textoParaPasar(credencial))}
              className="flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              <Copy className="h-4 w-4" />
              Copiar mensaje con los datos
            </button>
            <button
              type="button"
              onClick={() => setCredencial(null)}
              className="h-10 rounded-md border border-border px-4 text-sm font-semibold text-foreground hover:bg-muted"
            >
              Listo, ya los pasé
            </button>
          </div>
        </div>
      )}

      <form ref={formRef} action={handleSubmit} className="grid gap-3 sm:grid-cols-2">
        <input name="nombre" placeholder="Nombre y apellido *" required className={inputClass} />
        <input name="email" type="email" placeholder="Email *" required className={inputClass} />
        <div className="flex gap-2">
          <input
            name="password"
            type="text"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            placeholder="Contraseña (si es usuario nuevo)"
            minLength={8}
            autoComplete="off"
            className={`${inputClass} min-w-0 flex-1 font-mono`}
          />
          <button
            type="button"
            onClick={() => setClave(generarClave())}
            className="flex h-10 shrink-0 items-center gap-2 rounded-md border border-border px-3 text-sm font-semibold text-foreground hover:bg-muted"
          >
            <Dices className="h-4 w-4" />
            Generar
          </button>
        </div>
        <select name="rol" value={rol} onChange={(e) => setRol(e.target.value)} required className={inputClass}>
          {roles(etiquetaProfesional).map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>

        {rol === "MEDICO" && (
          <>
            <select
              name="profesionalId"
              value={profesionalId}
              onChange={(e) => setProfesionalId(e.target.value)}
              required
              className={`${inputClass} sm:col-span-2`}
            >
              <option value="__nuevo__">Crear el profesional ahora (matrícula y especialidad)</option>
              {profesionalesSinUsuario.map((p) => (
                <option key={p.id} value={p.id}>
                  Vincular a {p.apellido}, {p.nombre} (ya cargado)
                </option>
              ))}
            </select>
            {profesionalId === "__nuevo__" && (
              <>
                <input name="apellidoProfesional" placeholder="Apellido *" required className={inputClass} />
                <input name="matricula" placeholder="Matrícula" className={inputClass} />
                <input
                  name="especialidad"
                  placeholder="Especialidad (ej: Traumatología)"
                  className={`${inputClass} sm:col-span-2`}
                />
              </>
            )}
          </>
        )}

        {error && <p className="text-sm text-destructive sm:col-span-2">{error}</p>}
        <button
          type="submit"
          disabled={pending}
          className="h-10 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50 sm:col-span-2 sm:w-fit"
        >
          {pending ? "Guardando..." : "Agregar usuario"}
        </button>
      </form>
    </>
  );
}
