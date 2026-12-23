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

function redactSensitiveText(value: string): string {
  return value
    .replace(
      /(\b(?:password|passwd|pwd|client[_-]?secret|access[_-]?token|refresh[_-]?token|api[_-]?key|private[_-]?key|jwt|secret)\s*[=:]\s*)(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi,
      `$1${CENSOR}`,
    )
    .replace(/(\bBearer\s+)[A-Za-z0-9._~+/-]+=*/gi, `$1${CENSOR}`);
}

function redactLine(line: string): string {
  const clean = JSON.parse(line, (key, value) => {
    if (sensitiveKeys.has(key.toLowerCase())) {
      return CENSOR;
    }

    if (typeof value === "string") {
      return redactSensitiveText(value);
    }

    return value;
  });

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
