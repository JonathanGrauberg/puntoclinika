"use client";

import { useEffect, useState, useTransition } from "react";
import { sileo } from "sileo";
import { guardarPreparacion } from "@/lib/actions/practicas";

const fieldClass =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-foreground";

interface Props {
  practicaId: string;
  preparacion: string;
  otrosNombres: string[];
  requierePedidoMedico: boolean;
}

export function PreparacionForm({ practicaId, preparacion, otrosNombres, requierePedidoMedico }: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  // Sin esto, un clic antes de que cargue la página envía el form "a la vieja" y no guarda.
  const [listo, setListo] = useState(false);
  useEffect(() => setListo(true), []);
  // Campos controlados: el form no se vacía después de guardar.
  const [texto, setTexto] = useState(preparacion);
  const [nombres, setNombres] = useState(otrosNombres.join(", "));
  const [pedido, setPedido] = useState(requierePedidoMedico);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await guardarPreparacion(practicaId, formData);
      if (result.error) {
        setError(result.error);
      } else {
        setError(undefined);
        sileo.success({ title: "Guardado" });
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-4 rounded-md border border-border bg-card p-5">
      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-foreground">¿Cómo se prepara el paciente?</span>
        <span className="mb-2 block text-xs text-muted-foreground">
          Escribilo como se lo dirías al paciente. Se le va a mandar tal cual.
        </span>
        <textarea
          name="preparacion"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={8}
          maxLength={2000}
          placeholder={"Ej:\n- Venir con 6 horas de ayuno.\n- Tomar 1 litro de agua una hora antes y no orinar."}
          className={fieldClass}
        />
      </label>

      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-foreground">¿De qué otra forma lo piden?</span>
        <span className="mb-2 block text-xs text-muted-foreground">Separados por coma.</span>
        <input
          name="otrosNombres"
          value={nombres}
          onChange={(e) => setNombres(e.target.value)}
          maxLength={500}
          placeholder="Ej: ecografía de panza, eco de abdomen"
          className={fieldClass}
        />
      </label>

      <label className="flex items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          name="requierePedidoMedico"
          checked={pedido}
          onChange={(e) => setPedido(e.target.checked)}
          className="h-4 w-4"
        />
        Tiene que traer pedido médico
      </label>

      {error && <p className="text-sm text-destructive">{error}</p>}
      <button
        type="submit"
        disabled={pending || !listo}
        className="h-11 rounded-md bg-primary px-6 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "Guardando..." : "Guardar"}
      </button>
    </form>
  );
}
