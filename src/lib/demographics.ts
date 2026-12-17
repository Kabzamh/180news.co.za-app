// Anonymous visitor demographics (area, age group, gender) for the CMS
// "Audience" report.
//
// The random per-device visitor id lives in newsroom.ts (getVisitorId) and
// rides along with every analytics event; answering the first-visit prompt
// upserts these answers against that id (saveVisitorDemographics, also in
// newsroom.ts next to the other public REST writes). The option lists mirror
// NewsletterSignup exactly so stored values always match the report's
// breakdown buckets.

export const AREAS = [
  'Gauteng',
  'Western Cape',
  'KwaZulu-Natal',
  'Eastern Cape',
  'Free State',
  'Limpopo',
  'Mpumalanga',
  'North West',
  'Northern Cape',
  'Outside South Africa',
]
export const AGE_GROUPS = ['Under 18', '18–24', '25–34', '35–44', '45–54', '55–64', '65+', 'Prefer not to say']
export const GENDERS = ['Female', 'Male', 'Non-binary', 'Prefer not to say']

const DONE_KEY = 'tg_demographics_done'

export type Demographics = { area: string; ageGroup: string; gender: string }

/** True once the reader has answered or dismissed the prompt (never shown again). */
export function demographicsDone(): boolean {
  try {
    return localStorage.getItem(DONE_KEY) === '1'
  } catch {
    return true
  }
}

export function markDemographicsDone(): void {
  try {
    localStorage.setItem(DONE_KEY, '1')
  } catch {
    /* ignore */
  }
}
