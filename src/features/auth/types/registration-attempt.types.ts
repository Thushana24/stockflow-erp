import type { RegistrationStatus } from "../../../../generated/prisma/enums";

export type AcquireRegistrationLeaseInput = {
  email: string;
  organizationName: string;
};

export type AcquireRegistrationLeaseResult =
  | {
      status: "acquired";
      attemptId: string;
      processingToken: string;
      registrationStatus: RegistrationStatus;
      organizationName: string;
      userId: string | null;
      organizationId: string | null;
    }
  | {
      status: "already-processing";
    };

export type RegistrationAttemptRow = {
  id: string;
  status: RegistrationStatus;
  organization_name: string;
  user_id: string | null;
  organization_id: string | null;
};

export type UpdateRegistrationAttemptInput = {
  attemptId: string;
  processingToken: string;
  status: RegistrationStatus;
  userId?: string;
  organizationId?: string;
  lastErrorCode?: string | null;
};
