// import { prisma } from "./prisma";

// async function main() {
//   try {
//     await prisma.$connect();

//     console.log("PostgreSQL connected successfully!");

//     const result = await prisma.$queryRaw`SELECT version()`;

//     console.log("Database version:", result);

//     // Prisma ORM read operation
//     // const organization = await prisma.organization.create({
//     //   data: {
//     //     name: "StockFlow Demo",
//     //     slug: "stockflow-demo",
//     //     email: "demo@stockflow.test",
//     //     country: "Sri Lanka",
//     //     currency: "LKR",
//     //   },
//     //   select: {
//     //     id: true,
//     //     name: true,
//     //     slug: true,
//     //     email: true,
//     //     createdAt: true,
//     //   },
//     // });

//     // const foundOrganization = await prisma.organization.findUnique({
//     //   where: {
//     //     slug: "stockflow-demo",
//     //   },
//     // });

//     // UPDATE operation
//     // const updatedOrganization = await prisma.organization.update({
//     //   where: {
//     //     slug: "stockflow-demo",
//     //   },
//     //   data: {
//     //     phone: "+94771234567",
//     //   },
//     //   select: {
//     //     id: true,
//     //     name: true,
//     //     slug: true,
//     //     phone: true,
//     //     updatedAt: true,
//     //   },
//     // });

//     // console.log("Updated organization:", updatedOrganization);

//     // DELETE operation
//     const deletedOrganization = await prisma.organization.delete({
//       where: {
//         slug: "stockflow-demo",
//       },
//       select: {
//         id: true,
//         name: true,
//         slug: true,
//       },
//     });

//     console.log("Deleted organization:", deletedOrganization);
//   } catch (error) {
//     console.error("Database connection failed:", error);
//     process.exitCode = 1;
//   } finally {
//     await prisma.$disconnect();
//   }
// }

// main();

import { prisma } from "./prisma";

async function main() {
  try {
    await prisma.$connect();

    console.log("PostgreSQL connected successfully!");

    const organization = await prisma.organization.upsert({
      where: {
        slug: "stockflow-demo",
      },
      update: {},
      create: {
        name: "StockFlow Demo",
        slug: "stockflow-demo",
        email: "demo@stockflow.test",
        country: "Sri Lanka",
        currency: "LKR",
      },
    });

    console.log("Organization:", organization);
  } catch (error) {
    console.error("Database test failed:", error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main();
