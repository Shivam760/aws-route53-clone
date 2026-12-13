import { z } from "zod";

const DOMAIN_REGEX =
  /^[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?(\.[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?)*$/i;

export const createHostedZoneSchema = z
  .object({
    domain_name: z
      .string()
      .trim()
      .min(1, "Domain name is required.")
      .max(253, "Domain name must be 253 characters or fewer.")
      .transform((val) => val.toLowerCase().replace(/\.+$/, ""))
      .refine((val) => DOMAIN_REGEX.test(val), {
        message: "Enter a valid domain name (e.g., example.com).",
      }),
    zone_type: z.enum(["PUBLIC", "PRIVATE"]),
    comment: z.string().trim().max(256, "Description cannot exceed 256 characters."),
    vpc_id: z.string().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.zone_type === "PRIVATE" && !data.vpc_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["vpc_id"],
        message: "Select an associated VPC for a Private hosted zone.",
      });
    }
  });

export const editHostedZoneSchema = z.object({
  comment: z.string().trim().max(256, "Description cannot exceed 256 characters."),
  vpc_id: z.string().optional().nullable(),
});
