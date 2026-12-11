-- CreateTable
CREATE TABLE "FichaPersonal" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT,
    "profesionalId" TEXT,
    "nombre" TEXT NOT NULL,
    "apellido" TEXT NOT NULL,
    "dni" TEXT,
    "cuil" TEXT,
    "fechaNacimiento" DATE,
    "telefono" TEXT,
    "email" TEXT,
    "direccion" TEXT,
    "localidad" TEXT,
    "puesto" TEXT,
    "fechaIngreso" DATE,
    "tarifaHora" DECIMAL(10,2),
    "puedeCubrirTecnico" BOOLEAN NOT NULL DEFAULT false,
    "notas" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FichaPersonal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FichaPersonal_tenantId_userId_key" ON "FichaPersonal"("tenantId", "userId");
CREATE UNIQUE INDEX "FichaPersonal_tenantId_profesionalId_key" ON "FichaPersonal"("tenantId", "profesionalId");
CREATE INDEX "FichaPersonal_tenantId_idx" ON "FichaPersonal"("tenantId");

-- AddForeignKey
ALTER TABLE "FichaPersonal" ADD CONSTRAINT "FichaPersonal_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FichaPersonal" ADD CONSTRAINT "FichaPersonal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FichaPersonal" ADD CONSTRAINT "FichaPersonal_profesionalId_fkey" FOREIGN KEY ("profesionalId") REFERENCES "Profesional"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RLS
ALTER TABLE "FichaPersonal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FichaPersonal" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "FichaPersonal"
  USING ("tenantId" = current_setting('app.tenant_id', true));
