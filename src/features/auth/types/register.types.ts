import type { RegisterOutput } from "../schemas/register.schema";

export type RegisterCredentials = Pick<
  RegisterOutput,
  "name" | "email" | "password" | "organizationName"
>;

export type RegisterWorkflowResult =
  | {
      status: "success";
    }
  | {
      status: "already-exists";
    }
  | {
      status: "verification-email-failed";
    };
