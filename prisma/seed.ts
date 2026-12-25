import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not defined");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const measurementUnits = [
  { code: "KG", name: "Kilogram", symbol: "kg", measurementType: "WEIGHT" },
  { code: "G", name: "Gram", symbol: "g", measurementType: "WEIGHT" },
  { code: "L", name: "Litre", symbol: "L", measurementType: "VOLUME" },
  { code: "ML", name: "Millilitre", symbol: "ml", measurementType: "VOLUME" },
  { code: "PCS", name: "Piece", symbol: "pcs", measurementType: "COUNT" },
  { code: "BOX", name: "Box", symbol: "box", measurementType: "COUNT" },
  { code: "M", name: "Metre", symbol: "m", measurementType: "LENGTH" },
  { code: "CM", name: "Centimetre", symbol: "cm", measurementType: "LENGTH" },
  { code: "SQM", name: "Square metre", symbol: "m²", measurementType: "AREA" },
] as const;

async function main() {
  for (const unit of measurementUnits) {
    await prisma.unitOfMeasurement.upsert({
      where: {
        code: unit.code,
      },
      create: unit,
      update: {},
    });
  }

  console.log(`Successfully seeded ${measurementUnits.length} measurement units.`);
}

main()
  .catch((error: unknown) => {
    console.error("Measurement unit seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
