-- AlterTable
ALTER TABLE "Turno" ADD COLUMN "creadoPorId" TEXT,
ADD COLUMN "llegadaEn" TIMESTAMP(3),
ADD COLUMN "inicioAtencionEn" TIMESTAMP(3),
ADD COLUMN "finAtencionEn" TIMESTAMP(3),
ADD COLUMN "canceladoEn" TIMESTAMP(3),
ADD COLUMN "ausenteEn" TIMESTAMP(3);

