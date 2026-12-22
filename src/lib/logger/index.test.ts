import { describe, test, expect } from "vitest";
import { Writable } from "node:stream";
import { createLogger } from "./index";

describe("Logger", () => {
  test("should redact password fields", () => {
    let output = "";

    const stream = new Writable({
      write(chunk, encoding, callback) {
        output += chunk.toString();
        callback();
      },
    });

    const logger = createLogger(stream);

    logger.info(
      {
        username: "admin",
        password: "my-secret-password",
      },
      "User login",
    );

    const log = JSON.parse(output);

    expect(log.username).toBe("admin");
    expect(log.password).toBe("[REDACTED]");
  });

  test("should redact authentication secrets", () => {
    let output = "";

    const stream = new Writable({
      write(chunk, encoding, callback) {
        output += chunk.toString();
        callback();
      },
    });

    const logger = createLogger(stream);

    logger.info(
      {
        accessToken: "access-123",
        refreshToken: "refresh-456",
        passwordHash: "hashed-password",
        clientSecret: "client-secret-789",
        apiKey: "api-key-123",
      },
      "Authentication event",
    );

    const log = JSON.parse(output);

    expect(log.accessToken).toBe("[REDACTED]");
    expect(log.refreshToken).toBe("[REDACTED]");
    expect(log.passwordHash).toBe("[REDACTED]");
    expect(log.clientSecret).toBe("[REDACTED]");
    expect(log.apiKey).toBe("[REDACTED]");
  });

  test("should redact nested sensitive fields", () => {
    let output = "";

    const stream = new Writable({
      write(chunk, encoding, callback) {
        output += chunk.toString();
        callback();
      },
    });

    const logger = createLogger(stream);

    logger.info(
      {
        user: {
          email: "admin@example.com",
          password: "secret123",
        },
        auth: {
          accessToken: "token123",
        },
        request: {
          headers: {
            authorization: "Bearer secret-token",
          },
        },
      },
      "Nested authentication event",
    );

    const log = JSON.parse(output);

    expect(log.user.password).toBe("[REDACTED]");
    expect(log.auth.accessToken).toBe("[REDACTED]");
    expect(log.request.headers.authorization).toBe("[REDACTED]");

    expect(log.user.email).toBe("admin@example.com");
  });

  test("should redact sensitive HTTP headers", () => {
    let output = "";

    const stream = new Writable({
      write(chunk, encoding, callback) {
        output += chunk.toString();
        callback();
      },
    });

    const logger = createLogger(stream);

    logger.info(
      {
        req: {
          headers: {
            "x-api-key": "secret-api-key",
            authorization: "Bearer secret-token",
            "content-type": "application/json",
          },
        },
        res: {
          headers: {
            "set-cookie": "session=secret-session",
          },
        },
      },
      "HTTP request completed",
    );

    const log = JSON.parse(output);

    expect(log.req.headers["x-api-key"]).toBe("[REDACTED]");
    expect(log.req.headers.authorization).toBe("[REDACTED]");
    expect(log.res.headers["set-cookie"]).toBe("[REDACTED]");

    expect(log.req.headers["content-type"]).toBe("application/json");
  });

  test("should redact sensitive fields inside arrays", () => {
    let output = "";

    const stream = new Writable({
      write(chunk, encoding, callback) {
        output += chunk.toString();
        callback();
      },
    });

    const logger = createLogger(stream);

    logger.info(
      {
        users: [
          {
            username: "admin",
            password: "admin-secret",
          },
          {
            username: "staff",
            password: "staff-secret",
          },
        ],
      },
      "Users retrieved",
    );

    const log = JSON.parse(output);

    expect(log.users[0].password).toBe("[REDACTED]");
    expect(log.users[1].password).toBe("[REDACTED]");

    expect(log.users[0].username).toBe("admin");
    expect(log.users[1].username).toBe("staff");
  });

  test("should respect the configured log level", () => {
    let output = "";

    const stream = new Writable({
      write(chunk, encoding, callback) {
        output += chunk.toString();
        callback();
      },
    });

    const logger = createLogger(stream);

    logger.debug("Debug message");
    logger.info("Info message");
    logger.warn("Warning message");
    logger.error("Error message");

    const logs = output
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));

    expect(logs.some((log) => log.msg === "Debug message")).toBe(false);
    expect(logs.some((log) => log.msg === "Info message")).toBe(true);
    expect(logs.some((log) => log.msg === "Warning message")).toBe(true);
    expect(logs.some((log) => log.msg === "Error message")).toBe(true);
  });

  test("should redact deeply nested sensitive fields", () => {
    let output = "";

    const stream = new Writable({
      write(chunk, encoding, callback) {
        output += chunk.toString();
        callback();
      },
    });

    const logger = createLogger(stream);

    logger.info(
      {
        company: {
          department: {
            employee: {
              credentials: {
                password: "secret123",
              },
            },
          },
        },
      },
      "Current logger protects password",
    );

    const log = JSON.parse(output);

    expect(log.company.department.employee.credentials.password).toBe("[REDACTED]");
  });

  test("should redact sensitive keys regardless of case", () => {
    let output = "";

    const stream = new Writable({
      write(chunk, encoding, callback) {
        output += chunk.toString();
        callback();
      },
    });

    const logger = createLogger(stream);

    logger.info(
      {
        password: "secret1",
        Password: "secret2",
        PASSWORD: "secret3",
        PaSsWoRd: "secret4",
      },
      "Case insensitive redaction",
    );

    const log = JSON.parse(output);

    expect(log.password).toBe("[REDACTED]");
    expect(log.Password).toBe("[REDACTED]");
    expect(log.PASSWORD).toBe("[REDACTED]");
    expect(log.PaSsWoRd).toBe("[REDACTED]");
  });

  test("should preserve non-sensitive null and primitive array values", () => {
    let output = "";

    const stream = new Writable({
      write(chunk, encoding, callback) {
        output += chunk.toString();
        callback();
      },
    });

    const logger = createLogger(stream);

    logger.info({
      username: null,
      roles: ["ADMIN", "MANAGER", "STAFF"],
      active: true,
    });

    const log = JSON.parse(output);

    expect(log.username).toBeNull();
    expect(log.roles).toEqual(["ADMIN", "MANAGER", "STAFF"]);
    expect(log.active).toBe(true);
  });
});
