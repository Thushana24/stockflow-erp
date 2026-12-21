import { ZodError } from "zod";

type ZodErrorResponse = {
  code: string;
  message: string;
  status: number;
  errors: {
    field: string;
    message: string;
  }[];
};

export function handleZodError(error: unknown): ZodErrorResponse | null {
  if (!(error instanceof ZodError)) {
    return null;
  }

  return {
    code: "validation-error",
    message: "Validation failed.",
    status: 400,
    errors: error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  };
}
