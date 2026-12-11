-- CreateTable
CREATE TABLE "HorarioAtencion" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "profesionalId" TEXT NOT NULL,
    "diaSemana" INTEGER NOT NULL,
    "desde" TEXT NOT NULL,
    "hasta" TEXT NOT NULL,
    "consultorioId" TEXT,
    "practicaIds" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "HorarioAtencion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HorarioAtencion_tenantId_profesionalId_idx" ON "HorarioAtencion"("tenantId", "profesionalId");

-- AddForeignKey
ALTER TABLE "HorarioAtencion" ADD CONSTRAINT "HorarioAtencion_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HorarioAtencion" ADD CONSTRAINT "HorarioAtencion_profesionalId_fkey" FOREIGN KEY ("profesionalId") REFERENCES "Profesional"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HorarioAtencion" ADD CONSTRAINT "HorarioAtencion_consultorioId_fkey" FOREIGN KEY ("consultorioId") REFERENCES "Consultorio"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RLS
ALTER TABLE "HorarioAtencion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "HorarioAtencion" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "HorarioAtencion"
  USING ("tenantId" = current_setting('app.tenant_id', true));
