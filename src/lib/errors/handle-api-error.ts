import { NextResponse } from "next/server";
import { AppError } from "./app-error";
import { handlePrismaError } from "./prisma-errors";
import { handleZodError } from "./zod-errors";
import { logger } from "../logger";

type ApiErrorResponse = {
  success: false;
  error: {
    code: string;
    message: string;
    details?: {
      field: string;
      message: string;
    }[];
  };
};

export function handleApiError(error: unknown): NextResponse<ApiErrorResponse> {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: error.code,
          message: error.message,
        },
      },
      {
        status: error.statusCode,
      },
    );
  }

  const prismaError = handlePrismaError(error);

  if (prismaError) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: prismaError.code,
          message: prismaError.message,
        },
      },
      {
        status: prismaError.status,
      },
    );
  }

  const zodError = handleZodError(error);

  if (zodError) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: zodError.code,
          message: zodError.message,
          details: zodError.errors,
        },
      },
      {
        status: zodError.status,
      },
    );
  }

  logger.error({ err: error }, "Unhandled API error");

  return NextResponse.json(
    {
      success: false,
      error: {
        code: "internal-server-error",
        message: "An unexpected error occurred.",
      },
    },
    {
      status: 500,
    },
  );
}
