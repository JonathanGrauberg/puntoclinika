// Crea usuarios demo para probar cada rol en el centro MÉDICO demo (slug "demo").
// Idempotente. Corre contra DIRECT_DATABASE_URL (solo bootstrap/demo, no producción).
import { PrismaClient, type RolTenant } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DIRECT_DATABASE_URL } },
});

const PASSWORD = "Demo2026!";

const USUARIOS: { email: string; nombre: string; rol: RolTenant }[] = [
  { email: "medico@demo.clinika", nombre: "Marta", rol: "MEDICO" },
  { email: "secretaria@demo.clinika", nombre: "Sofía Secretaria", rol: "SECRETARIA" },
  { email: "auditor@demo.clinika", nombre: "Alberto Auditor", rol: "AUDITOR" },
];

async function main() {
  const tenant = await prisma.tenant.findUnique({ where: { slug: "demo" } });
  if (!tenant) throw new Error('No existe el centro "demo". Corré primero: npm run seed');

  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  for (const u of USUARIOS) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { passwordHash },
      create: { email: u.email, nombre: u.nombre, passwordHash },
    });
    await prisma.membership.upsert({
      where: { userId_tenantId: { userId: user.id, tenantId: tenant.id } },
      update: { rol: u.rol },
      create: { userId: user.id, tenantId: tenant.id, rol: u.rol },
    });

    if (u.rol === "MEDICO") {
      const existe = await prisma.profesional.findFirst({
        where: { tenantId: tenant.id, userId: user.id },
      });
      if (!existe) {
        await prisma.profesional.create({
          data: {
            tenantId: tenant.id,
            userId: user.id,
            nombre: "Marta",
            apellido: "Demo",
            especialidad: "Clínica médica",
          },
        });
      }
    }
    console.log(`${u.rol.padEnd(10)} ${u.email} / ${PASSWORD}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
