import { z } from 'zod'

export const JOB_TYPES = ['epoxy', 'waterproofing', 'tender', 'other'] as const

export const jobIdSchema = z
  .string()
  .trim()
  .uuid()

export const createJobSchema = z.object({
  title: z.string().trim().min(1).max(200),
  job_type: z.enum(JOB_TYPES),
  site_name: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((value) => (value ? value : null)),
})

export const inviteClientSchema = z.object({
  job_id: jobIdSchema,
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  full_name: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((value) => value ?? ''),
})
