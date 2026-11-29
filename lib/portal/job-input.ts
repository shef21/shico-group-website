import { z } from 'zod'

export const JOB_TYPES = ['epoxy', 'waterproofing', 'tender', 'other'] as const

export const JOB_TYPE_LABELS: Record<(typeof JOB_TYPES)[number], string> = {
  epoxy: 'Epoxy flooring',
  waterproofing: 'Roof waterproofing',
  tender: 'Construction tender',
  other: 'Other',
}

export const CLIENT_JOB_STATUSES = ['active', 'completed'] as const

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

export const methodologyFilenameSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)

export const ingestMethodologySchema = z.object({
  job_id: jobIdSchema,
  path: z.string().trim().min(1).max(200),
  filename: methodologyFilenameSchema,
})

export const proposedStageSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((value) => (value ? value : null)),
  estimated_duration: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((value) => (value ? value : null)),
  is_hold_point: z.boolean(),
  hold_point_notes: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((value) => (value ? value : null)),
})

export const saveStagesSchema = z.object({
  job_id: jobIdSchema,
  stages: z.array(proposedStageSchema).max(40),
})
