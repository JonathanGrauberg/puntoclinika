"use client";

import { useState, useTransition } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { sileo } from "sileo";
import { crearTurno, actualizarTurno, cancelarTurno } from "@/lib/actions/turnos";
import type { TurnoFormState } from "@/lib/actions/turnos";
import { PacientePicker, type PacienteOption } from "@/components/pacientes/paciente-picker";
import { toISODate } from "@/lib/date-utils";
import {
  bloqueQueCubre,
  diaSemanaDe,
  fechasDisponibles,
  horasDisponibles,
  aMin,
  type BloqueHorario,
} from "@/lib/horarios-util";

const DIAS_CORTO = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
function fechaLegible(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${DIAS_CORTO[diaSemanaDe(iso)]} ${d}/${m}/${y}`;
}

export interface PracticaOption {
  id: string;
  nombre: string;
  duracionMin: number;
  requiereAutorizacionOS: boolean;
}

export interface ConsultorioOption {
  id: string;
  nombre: string;
}

export interface TurnoExistente {
  id: string;
  pacienteId: string;
  profesionalId: string;
  practicaId: string;
  consultorioId: string | null;
  fechaHora: Date;
  notas: string | null;
  numeroAutorizacionOS: string | null;
}

const inputClass =
  "h-11 rounded-md border border-border bg-background px-3 text-[15px] text-foreground outline-none focus:border-foreground";
const labelClass = "text-sm font-semibold text-foreground";

function toTimeValue(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function TurnoModal({
  open,
  onOpenChange,
  slot,
  turno,
  profesionalId,
  pacientes,
  practicas,
  consultorios,
  horarios,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slot?: { fecha: Date; hora: string; consultorioId?: string } | null;
  turno?: TurnoExistente | null;
  profesionalId: string;
  pacientes: PacienteOption[];
  practicas: PracticaOption[];
  consultorios: ConsultorioOption[];
  horarios: BloqueHorario[];
}) {
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<TurnoFormState>({});
  const [pacienteId, setPacienteId] = useState(turno?.pacienteId ?? "");
  const [practicaId, setPracticaId] = useState(turno?.practicaId ?? "");
  const [confirmandoCancelar, setConfirmandoCancelar] = useState(false);

  const practicaSeleccionada = practicas.find((p) => p.id === practicaId);

  // Con horarios cargados, fecha y hora se eligen de listas: solo los días y
  // horas en que el profesional atiende. Sin horarios, quedan libres como antes.
  const restringido = horarios.length > 0;
  const fechaInicial = toISODate(turno?.fechaHora ?? slot?.fecha ?? new Date());
  const horaInicial = turno ? toTimeValue(turno.fechaHora) : slot?.hora ?? "08:00";

  const opcionesFecha = (() => {
    const l = fechasDisponibles(horarios);
    if (turno && !l.includes(fechaInicial)) l.unshift(fechaInicial);
    return l;
  })();
  const horasDe = (f: string, actual?: string) => {
    const l = horasDisponibles(horarios, f);
    if (turno && actual && f === fechaInicial && !l.includes(actual)) l.unshift(actual);
    return l;
  };
  const cercana = (l: string[], h: string) =>
    l.length === 0 ? "" : l.reduce((a, b) => (Math.abs(aMin(b) - aMin(h)) < Math.abs(aMin(a) - aMin(h)) ? b : a));

  const [fecha, setFecha] = useState(() => {
    if (!restringido) return fechaInicial;
    // Sin casillero elegido ni turno: el próximo día con lugar.
    if (!turno && !slot) return opcionesFecha.find((f) => horasDe(f).length > 0) ?? fechaInicial;
    return opcionesFecha.includes(fechaInicial) ? fechaInicial : (opcionesFecha[0] ?? fechaInicial);
  });
  const [hora, setHora] = useState(() => {
    if (!restringido) return horaInicial;
    const l = horasDe(fecha, turno ? horaInicial : undefined);
    return !turno && !slot ? (l[0] ?? "") : (cercana(l, horaInicial) || (l[0] ?? ""));
  });
  const [consultorioId, setConsultorioId] = useState(() => {
    if (turno?.consultorioId) return turno.consultorioId;
    if (slot?.consultorioId) return slot.consultorioId;
    return restringido && hora ? (bloqueQueCubre(horarios, fecha, hora)?.consultorioId ?? "") : "";
  });

  function cambiarFecha(f: string) {
    setFecha(f);
    const l = horasDe(f, turno ? horaInicial : undefined);
    const h = cercana(l, hora) || (l[0] ?? "");
    setHora(h);
    if (!turno && h) setConsultorioId(bloqueQueCubre(horarios, f, h)?.consultorioId ?? "");
  }
  function cambiarHora(h: string) {
    setHora(h);
    if (!turno) setConsultorioId(bloqueQueCubre(horarios, fecha, h)?.consultorioId ?? consultorioId);
  }

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const result = turno ? await actualizarTurno(turno.id, formData) : await crearTurno(formData);
      if (result?.error) {
        setState(result);
      } else {
        setState({});
        sileo.success({ title: turno ? "Turno actualizado" : "Turno creado" });
        onOpenChange(false);
      }
    });
  }

  function handleCancelar() {
    if (!turno) return;
    startTransition(async () => {
      await cancelarTurno(turno.id);
      sileo.success({ title: "Turno cancelado" });
      onOpenChange(false);
    });
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-md border border-border bg-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <Dialog.Title className="text-lg font-bold text-foreground">
              {turno ? "Editar turno" : "Nuevo turno"}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button aria-label="Cerrar" className="text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <form action={handleSubmit} className="flex flex-col gap-4">
            <input type="hidden" name="profesionalId" value={profesionalId} />

            <div className="flex flex-col gap-1.5">
              <label className={labelClass}>Paciente *</label>
              <PacientePicker
                name="pacienteId"
                pacientes={pacientes}
                value={pacienteId}
                onChange={setPacienteId}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="practicaId" className={labelClass}>
                Práctica *
              </label>
              <select
                id="practicaId"
                name="practicaId"
                required
                value={practicaId}
                onChange={(e) => setPracticaId(e.target.value)}
                className={inputClass}
              >
                <option value="" disabled>
                  Seleccionar práctica
                </option>
                {practicas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} ({p.duracionMin} min)
                  </option>
                ))}
              </select>
            </div>

            {practicaSeleccionada?.requiereAutorizacionOS && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="numeroAutorizacionOS" className={labelClass}>
                  N.º de autorización (obra social)
                </label>
                <input
                  id="numeroAutorizacionOS"
                  name="numeroAutorizacionOS"
                  placeholder="Pendiente si se deja vacío"
                  defaultValue={turno?.numeroAutorizacionOS ?? ""}
                  className={inputClass}
                />
              </div>
            )}

            {consultorios.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="consultorioId" className={labelClass}>
                  Consultorio
                </label>
                <select
                  id="consultorioId"
                  name="consultorioId"
                  value={consultorioId}
                  onChange={(e) => setConsultorioId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Sin asignar</option>
                  {consultorios.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {restringido ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="fecha" className={labelClass}>
                      Día *
                    </label>
                    <select
                      id="fecha"
                      name="fecha"
                      required
                      value={fecha}
                      onChange={(e) => cambiarFecha(e.target.value)}
                      className={inputClass}
                    >
                      {opcionesFecha.map((f) => (
                        <option key={f} value={f}>
                          {fechaLegible(f)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="hora" className={labelClass}>
                      Hora *
                    </label>
                    <select
                      id="hora"
                      name="hora"
                      required
                      value={hora}
                      onChange={(e) => cambiarHora(e.target.value)}
                      className={inputClass}
                    >
                      {horasDe(fecha, turno ? horaInicial : undefined).length === 0 && (
                        <option value="">Sin horarios</option>
                      )}
                      {horasDe(fecha, turno ? horaInicial : undefined).map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="-mt-2 text-xs text-muted-foreground">
                  Solo se muestran los días y horas en que este profesional atiende.
                </p>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="fecha" className={labelClass}>
                    Fecha *
                  </label>
                  <input
                    id="fecha"
                    name="fecha"
                    type="date"
                    required
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="hora" className={labelClass}>
                    Hora *
                  </label>
                  <input
                    id="hora"
                    name="hora"
                    type="time"
                    required
                    value={hora}
                    onChange={(e) => setHora(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="notas" className={labelClass}>
                Notas
              </label>
              <textarea
                id="notas"
                name="notas"
                rows={2}
                defaultValue={turno?.notas ?? ""}
                className="rounded-md border border-border bg-background px-3 py-2 text-[15px] text-foreground outline-none focus:border-foreground"
              />
            </div>

            {state.error && <p className="text-sm text-destructive">{state.error}</p>}

            <div className="flex items-center justify-between gap-2 pt-2">
              {turno ? (
                confirmandoCancelar ? (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-foreground">¿Seguro?</span>
                    <button
                      type="button"
                      onClick={handleCancelar}
                      disabled={pending}
                      className="h-9 rounded-md bg-destructive px-3 text-sm font-semibold text-destructive-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      {pending ? "Cancelando..." : "Sí, cancelar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmandoCancelar(false)}
                      className="h-9 rounded-md border border-border px-3 text-sm font-semibold text-foreground hover:bg-muted"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmandoCancelar(true)}
                    disabled={pending}
                    className="h-11 rounded-md border border-destructive/40 px-4 text-[15px] font-semibold text-destructive hover:bg-destructive/5"
                  >
                    Cancelar turno
                  </button>
                )
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={pending || !pacienteId || !hora}
                className="h-11 rounded-md bg-primary px-6 text-[15px] font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {pending ? "Guardando..." : turno ? "Guardar cambios" : "Crear turno"}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
