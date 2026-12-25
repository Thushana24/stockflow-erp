const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("Integration tests require DATABASE_URL.");
}

let parsedUrl: URL;

try {
  parsedUrl = new URL(databaseUrl);
} catch {
  throw new Error("Integration tests received an invalid DATABASE_URL.");
}

const databaseName = parsedUrl.pathname.replace(/^\/+/, "");

if (databaseName !== "stockflow_test") {
  throw new Error("Integration tests can only run against stockflow_test.");
}

if (!["localhost", "127.0.0.1"].includes(parsedUrl.hostname)) {
  throw new Error("Integration tests can only run against a local PostgreSQL server.");
}
