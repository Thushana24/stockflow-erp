import { auth } from "@/lib/auth";
import type { SendVerificationEmailInput } from "../../types/verification.types";

export async function sendVerificationEmail({ email }: SendVerificationEmailInput): Promise<void> {
  const result = await auth.api.sendVerificationEmail({
    body: {
      email,
    },
  });

  if (!result.status) {
    throw new Error("Unable to send verification email.");
  }
}
