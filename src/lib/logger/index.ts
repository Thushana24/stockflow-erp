import "server-only";

import pino from "pino";
import type { DestinationStream } from "pino";

const isDevelopment = process.env.NODE_ENV === "development";

const CENSOR = "[REDACTED]";

// Write these in lowercase: matching ignores case
const sensitiveKeys = new Set([
  "password",
  "passwordhash",
  "token",
  "accesstoken",
  "refreshtoken",
  "secret",
  "clientsecret",
  "authorization",
  "cookie",
  "set-cookie",
  "apikey",
  "x-api-key",
]);

function redactLine(line: string): string {
  const clean = JSON.parse(line, (key, value) =>
    sensitiveKeys.has(key.toLowerCase()) ? CENSOR : value,
  );

  return JSON.stringify(clean) + "\n";
}

export function createLogger(destination?: DestinationStream) {
  return pino(
    {
      name: "stockflow-erp",
      level: process.env.LOG_LEVEL || (isDevelopment ? "debug" : "info"),
      hooks: { streamWrite: redactLine },
    },
    destination,
  );
}

export const logger = createLogger();
