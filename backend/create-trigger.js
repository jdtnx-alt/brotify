const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Creando trigger de eliminación en cascada para Dueños...');

  await prisma.$executeRawUnsafe(`
    CREATE TRIGGER IF NOT EXISTS delete_farm_owner
    AFTER DELETE ON Farm
    FOR EACH ROW
    BEGIN
      DELETE FROM User WHERE id = OLD.ownerId;
    END;
  `);

  console.log('¡Trigger "delete_farm_owner" creado exitosamente en SQLite!');
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
