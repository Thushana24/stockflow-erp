import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";

import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email/send-email";

export const auth = betterAuth({
  appName: "StockFlow ERP",

  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,

    sendResetPassword: async ({ user, token }) => {
      const baseUrl = process.env.BETTER_AUTH_URL;

      if (!baseUrl) {
        throw new Error("BETTER_AUTH_URL is not configured");
      }

      const resetUrl = new URL("/reset-password", baseUrl);

      resetUrl.searchParams.set("token", token);

      await sendEmail({
        to: user.email,
        subject: "Reset your StockFlow ERP password",
        text: `Use this link to reset your password: ${resetUrl.toString()}`,
        html: `
      <h2>Password reset request</h2>
      <p>We received a request to reset your StockFlow ERP password.</p>
      <p><a href="${resetUrl.toString()}">Reset your password</a></p>
      <p>If you did not request this, you can safely ignore this email.</p>
    `,
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,

    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Verify your StockFlow ERP email address",
        text: `Verify your email address using this link: ${url}`,
        html: `
          <h2>Welcome to StockFlow ERP!</h2>
          <p>Please verify your email address to activate your account.</p>
          <p><a href="${url}">Verify email address</a></p>
        `,
      });
    },
  },

  user: {
    additionalFields: {
      isActive: {
        type: "boolean",
        required: false,
        defaultValue: true,
        input: false,
        returned: true,
      },
    },
  },

  advanced: {
    database: {
      generateId: "uuid",
    },
  },

  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const user = await prisma.user.findUnique({
            where: {
              id: session.userId,
            },
            select: {
              isActive: true,
            },
          });

          return user?.isActive === true;
        },
      },
    },
  },
});
