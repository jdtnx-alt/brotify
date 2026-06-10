const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const result = await prisma.environmentalData.deleteMany({});
  console.log(`Datos eliminados: ${result.count} registros`);
  await prisma.$disconnect();
}

main().catch(console.error);
