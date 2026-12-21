import { describe, expect, test } from "vitest";
import { AppError } from "./app-error";

describe("AppError", () => {
  test("should create an instance of AppError", () => {
    const error = new AppError(404, "organization-not-found", "Organization not found");

    expect(error).toBeInstanceOf(AppError);
  });

  test("should extend the built-in Error class", () => {
    const error = new AppError(404, "organization-not-found", "Organization not found");

    expect(error).toBeInstanceOf(Error);
  });

  test("should set the correct error message", () => {
    const error = new AppError(404, "organization-not-found", "Organization not found");

    expect(error.message).toBe("Organization not found");
  });

  test("should set the correct error name", () => {
    const error = new AppError(404, "organization-not-found", "Organization not found");

    expect(error.name).toBe("AppError");
  });

  test("should set the correct status code", () => {
    const error = new AppError(404, "organization-not-found", "Organization not found");

    expect(error.statusCode).toBe(404);
  });

  test("should set the correct application error code", () => {
    const error = new AppError(404, "organization-not-found", "Organization not found");

    expect(error.code).toBe("organization-not-found");
  });
});
