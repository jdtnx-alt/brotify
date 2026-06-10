const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Buscando fincas para eliminar (que contengan "test" o "rancho")...');

  const farms = await prisma.farm.findMany({
    include: {
      owner: true
    }
  });

  const toDelete = farms.filter(f => {
    const name = f.name.toLowerCase();
    return name.includes('test') || name.includes('rancho');
  });

  if (toDelete.length === 0) {
    console.log('No se encontraron fincas con "test" o "rancho" en su nombre.');
    return;
  }

  console.log(`Se encontraron ${toDelete.length} fincas para eliminar:`, toDelete.map(f => f.name));

  for (const farm of toDelete) {
    console.log(`\nProcesando eliminación de la finca: "${farm.name}" (ID: ${farm.id})`);

    // 1. Eliminar datos ambientales asociados
    const envDeleted = await prisma.environmentalData.deleteMany({
      where: { farmId: farm.id }
    });
    console.log(`- Datos ambientales eliminados: ${envDeleted.count}`);

    // 2. Eliminar sensores asociados
    const sensorsDeleted = await prisma.sensor.deleteMany({
      where: { farmId: farm.id }
    });
    console.log(`- Sensores eliminados: ${sensorsDeleted.count}`);

    // 3. Eliminar alertas asociadas
    const alertsDeleted = await prisma.alert.deleteMany({
      where: { farmId: farm.id }
    });
    console.log(`- Alertas eliminadas: ${alertsDeleted.count}`);

    // 4. Eliminar actividades asociadas
    const activitiesDeleted = await prisma.activity.deleteMany({
      where: { farmId: farm.id }
    });
    console.log(`- Actividades eliminadas: ${activitiesDeleted.count}`);

    // 5. Eliminar códigos de invitación asociados
    const invitesDeleted = await prisma.invitationCode.deleteMany({
      where: { farmId: farm.id }
    });
    console.log(`- Códigos de invitación eliminados: ${invitesDeleted.count}`);

    // 6. Eliminar recomendaciones asociadas
    const recsDeleted = await prisma.recommendation.deleteMany({
      where: { farmId: farm.id }
    });
    console.log(`- Recomendaciones eliminadas: ${recsDeleted.count}`);

    // 7. Eliminar reportes asociados
    const reportsDeleted = await prisma.report.deleteMany({
      where: { farmId: farm.id }
    });
    console.log(`- Reportes eliminados: ${reportsDeleted.count}`);

    // 8. Desvincular trabajadores (establecer su farmId en null)
    const workersUpdated = await prisma.user.updateMany({
      where: { farmId: farm.id },
      data: { farmId: null }
    });
    console.log(`- Trabajadores desvinculados: ${workersUpdated.count}`);

    // 9. Finalmente, eliminar la finca
    await prisma.farm.delete({
      where: { id: farm.id }
    });
    console.log(`¡Finca "${farm.name}" eliminada exitosamente!`);
  }

  console.log('\n--- Limpieza de base de datos finalizada ---');
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
