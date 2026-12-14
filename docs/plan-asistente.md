# Asistente de pacientes: plan de los pasos 1 y 2

Estado: propuesta. No se tocó código ni base de datos.

## Objetivo

Que cada centro cargue una sola vez lo que hoy la secretaria repite por WhatsApp
(preparación de estudios, coberturas, preguntas frecuentes), y probar el asistente
dentro de .clinika antes de conectar WhatsApp. IGM es el primer centro en usarlo.

## Paso 1: cargar la información

Sirve desde el primer día, con o sin asistente.

### Pantallas

1. **Prácticas → editar:** preparación para el paciente, otros nombres con los que
   la piden ("ecografía de panza") y si hace falta pedido médico.
2. **Obras Sociales → entrar a una:** si se acepta, coseguro, requisitos (token de
   PAMI, app, link al video) y excepciones por práctica. Incluye pegar la lista
   completa desde Excel.
3. **Configuración → Información para pacientes:** dirección, teléfono, qué hay que
   llevar y preguntas frecuentes.
4. **En el turno:** ver la preparación y el coseguro que corresponden, con un botón
   "Enviar por WhatsApp" que abre el mensaje ya escrito (turno + indicaciones).

Editan los administradores; la secretaria ve y envía.

### Modelo de datos

Cambios en tablas existentes (solo se agregan columnas):

```prisma
model Practica {
  preparacion          String?  // texto que se le manda al paciente
  otrosNombres         String[] @default([])
  requierePedidoMedico Boolean  @default(true)
}

model ObraSocial {
  aceptada        Boolean  @default(true)
  coseguroGeneral Decimal? @db.Decimal(10, 2) // null = consultar, 0 = no abona
  requisitos      String?
  linkAyuda       String?
}
```

Tablas nuevas, todas con `tenantId` y RLS:

```prisma
// Excepción a la regla general de una obra social para una práctica.
model CoberturaPractica {
  id                   String   @id @default(cuid())
  tenantId             String
  obraSocialId         String
  practicaId           String
  cubre                Boolean  @default(true)
  coseguro             Decimal? @db.Decimal(10, 2) // null = usa el general
  requiereAutorizacion Boolean? // null = usa lo de la práctica
  nota                 String?

  @@unique([obraSocialId, practicaId])
}

// Una por centro.
model InfoCentro {
  tenantId            String  @id
  direccion           String?
  telefono            String?
  queLlevar           String? // "pedido médico y DNI"
  nombreAsistente     String?
}

model PreguntaFrecuente {
  id        String  @id @default(cuid())
  tenantId  String
  pregunta  String
  respuesta String
  linkUrl   String?
  activo    Boolean @default(true)
}
```

## Paso 2: el asistente, en un chat de prueba

### Pantalla

**Asistente → Probar:** un chat como el de WhatsApp. Se escribe como si fuera un
paciente y abajo de cada respuesta se ve de qué dato salió. La agenda se consulta
de verdad, pero el turno se **simula** (no ocupa lugar).

### Qué puede hacer (y nada más)

| Herramienta | Para qué |
|---|---|
| Buscar estudios | Si se hace, quién lo hace y cómo prepararse |
| Ver horarios libres | Desde la agenda, con filtro "antes de tal fecha" |
| Consultar cobertura | Coseguro y requisitos de la obra social |
| Información del centro | Dirección, qué llevar, preguntas frecuentes |
| Agendar turno | Solo después de un "sí" explícito |
| Derivar a la secretaria | Si falta un dato, hay síntomas o lo piden |

No da consejos médicos ni informa nada que no esté cargado.

### Modelo de datos

```prisma
model Conversacion {
  id         String   @id @default(cuid())
  tenantId   String
  canal      String   // "prueba" | "whatsapp"
  telefono   String?
  pacienteId String?
  estado     String   @default("activa") // activa | derivada | cerrada
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt
}

model MensajeConversacion {
  id             String   @id @default(cuid())
  tenantId       String
  conversacionId String
  autor          String   // "paciente" | "asistente" | "personal"
  texto          String
  detalle        Json?    // herramientas usadas
  tokensEntrada  Int?     // para medir el costo real
  tokensSalida   Int?
  createdAt      DateTime @default(now())
}
```

Se suma el módulo `ASISTENTE` para activarlo por centro desde el panel de dueño.

### Lo que hace falta para este paso

- Una clave de API de Claude, cargada por vos en `.env` y en Vercel.
- Un límite de gasto en esa cuenta, y un tope de mensajes por conversación.

## Orden de trabajo

Un commit por punto, probando cada uno.

1. Migración del paso 1.
2. Preparación en prácticas.
3. Coberturas de obras sociales y carga desde Excel.
4. Información para pacientes y preguntas frecuentes.
5. Preparación y coseguro en el turno, con envío por WhatsApp.
6. Migración del paso 2, módulo y chat de prueba.

## Para pedirle a IGM

- Lista de estudios, con la preparación de cada uno y qué profesional lo hace.
- Obras sociales que aceptan, con coseguros y requisitos.
- Las preguntas que más les hacen y los links a sus videos.

Importante: en los horarios de cada profesional hay que marcar sus prácticas. Si
quedan sin marcar, la app entiende que hace todas.

## Para confirmar

1. ¿El coseguro cambia según el **plan** de la obra social? El diseño de arriba no
   lo contempla; si cambia, se agrega antes de la migración.
2. ¿La secretaria también puede editar esta información?
