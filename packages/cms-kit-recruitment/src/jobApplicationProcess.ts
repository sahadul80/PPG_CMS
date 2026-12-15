export type JobApplicationProcessStepId = 'details' | 'resume' | 'submit'

export type JobApplicationProcessStep = {
  id: JobApplicationProcessStepId
  visible: boolean
  titleEn: string
  titleBn: string
  descriptionEn: string
  descriptionBn: string
}

export type JobApplicationProcessConfig = {
  version: 1
  visible: boolean
  steps: JobApplicationProcessStep[]
}

export const DEFAULT_JOB_APPLICATION_PROCESS: JobApplicationProcessConfig = {
  version: 1,
  visible: true,
  steps: [
    {
      id: 'details', visible: true,
      titleEn: 'Your details', titleBn: 'Your details',
      descriptionEn: 'Provide your contact and basic information.', descriptionBn: 'Provide your contact and basic information.',
    },
    {
      id: 'resume', visible: true,
      titleEn: 'Attach CV', titleBn: 'Attach CV',
      descriptionEn: 'Attach your latest resume.', descriptionBn: 'Attach your latest resume.',
    },
    {
      id: 'submit', visible: true,
      titleEn: 'Submit & track', titleBn: 'Submit & track',
      descriptionEn: 'Submit and keep your reference number.', descriptionBn: 'Submit and keep your reference number.',
    },
  ],
}

export function normalizeJobApplicationProcessConfig(value: unknown): JobApplicationProcessConfig {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return DEFAULT_JOB_APPLICATION_PROCESS
  const input = value as Partial<JobApplicationProcessConfig>
  const savedSteps = Array.isArray(input.steps) ? input.steps : []
  const steps = DEFAULT_JOB_APPLICATION_PROCESS.steps.map((fallback) => {
    const saved = savedSteps.find((step) => step && typeof step === 'object' && step.id === fallback.id)
    if (!saved) return fallback
    return {
      ...fallback,
      visible: typeof saved.visible === 'boolean' ? saved.visible : fallback.visible,
      titleEn: typeof saved.titleEn === 'string' && saved.titleEn.trim() ? saved.titleEn.trim() : fallback.titleEn,
      titleBn: typeof saved.titleBn === 'string' ? saved.titleBn.trim() : fallback.titleBn,
      descriptionEn: typeof saved.descriptionEn === 'string' ? saved.descriptionEn.trim() : fallback.descriptionEn,
      descriptionBn: typeof saved.descriptionBn === 'string' ? saved.descriptionBn.trim() : fallback.descriptionBn,
    }
  })
  return { version: 1, visible: typeof input.visible === 'boolean' ? input.visible : true, steps }
}
