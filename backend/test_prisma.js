const { PrismaClient } = require('@prisma/client');

try {
  const prisma = new PrismaClient({});
  console.log("Success with datasourceUrl");
} catch (e) {
  console.error("Failed with datasourceUrl", e.message);
}
