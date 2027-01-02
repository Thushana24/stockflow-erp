import { z } from "zod";

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must contain at least 2 characters.")
      .max(100, "Name must not exceed 100 characters."),

    email: z
      .string()
      .trim()
      .email("Please enter a valid email address.")
      .max(254, "Email must not exceed 254 characters."),

    password: z
      .string()
      .min(8, "Password must contain at least 8 characters.")
      .max(128, "Password must not exceed 128 characters."),

    organizationName: z
      .string()
      .trim()
      .min(2, "Organization name must contain at least 2 characters.")
      .max(255, "Organization name must not exceed 255 characters."),

    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type RegisterInput = z.infer<typeof registerSchema>;
export type RegisterOutput = z.output<typeof registerSchema>;
