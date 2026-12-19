
import { prisma } from "./prisma";

async function main() {
  try {
    await prisma.$connect();

    console.log("PostgreSQL connected successfully!");

    const result = await prisma.$queryRaw`SELECT version()`;

    console.log("Database version:", result);
  } catch (error) {
    console.error("Database connection failed:", error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
