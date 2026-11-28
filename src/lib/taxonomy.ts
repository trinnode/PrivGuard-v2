/** Ported from the original taxonomy, extended with machine-readable labels. */

export const PLATFORM_CATEGORIES = [
  { value: "social_media", label: "Social media", detail: "WhatsApp, X, Instagram, TikTok" },
  { value: "messaging", label: "Messaging", detail: "Telegram, Signal, SMS" },
  { value: "learning", label: "Learning platform", detail: "Google Classroom, Moodle, Blackboard" },
  { value: "video_conference", label: "Video conferencing", detail: "Zoom, Meet, Teams" },
  { value: "email", label: "Email", detail: "Gmail, Outlook, institutional mail" },
  { value: "cloud_storage", label: "Cloud storage", detail: "Drive, OneDrive, Dropbox" },
  { value: "mobile_app", label: "Mobile application", detail: "A phone app" },
  { value: "website", label: "Website or portal", detail: "A public or private web service" },
  { value: "other", label: "Somewhere else", detail: "Another platform" },
] as const;

export const INCIDENT_CLASSIFICATIONS = [
  { value: "unauthorized_access", label: "Someone accessed my account without permission" },
  { value: "doxxing", label: "My private information was shared publicly" },
  { value: "impersonation", label: "Someone pretended to be me online" },
  { value: "nonconsensual_sharing", label: "Private images or messages were shared" },
  { value: "cyberstalking", label: "Repeated unwanted attention or surveillance" },
  { value: "harassment", label: "Abusive, threatening or degrading messages" },
  { value: "doxxing_threat", label: "A threat to expose my personal information" },
  { value: "revenge_porn", label: "Intimate images were distributed without consent" },
  { value: "phishing", label: "A fraudulent attempt to get my information" },
  { value: "account_takeover", label: "Someone took control of my account" },
  { value: "data_breach", label: "My data was exposed through a platform breach" },
  { value: "surveillance", label: "I was monitored without my knowledge" },
  { value: "outing", label: "My private identity or status was revealed" },
  { value: "other", label: "Something else not listed here" },
] as const;

export const HARM_CATEGORIES = [
  { value: "anxiety", label: "Anxiety or persistent worry", type: "psychological" },
  { value: "humiliation", label: "Humiliation or public shame", type: "psychological" },
  { value: "distress", label: "Psychological distress", type: "psychological" },
  { value: "fear_safety", label: "Fear for my physical safety", type: "psychological" },
  { value: "loss_trust", label: "Loss of trust in others", type: "psychological" },
  { value: "self_blame", label: "Blaming myself", type: "psychological" },
  { value: "isolation", label: "Withdrawing from people", type: "psychological" },
  { value: "academic_anxiety", label: "Fear of academic consequences", type: "psychological" },
  { value: "ptsd_symptoms", label: "Trauma symptoms", type: "psychological" },
  { value: "reputation", label: "Damage to my reputation", type: "tangible" },
  { value: "academic_penalty", label: "Academic penalty", type: "tangible" },
  { value: "financial_loss", label: "Financial loss", type: "tangible" },
  { value: "lost_opportunity", label: "Lost opportunity", type: "tangible" },
  { value: "social_ostracism", label: "Exclusion by peers", type: "tangible" },
  { value: "employment_impact", label: "Impact on employment", type: "tangible" },
  { value: "physical_safety", label: "Real-world safety threat", type: "tangible" },
  { value: "other_harm", label: "Another kind of harm", type: "other" },
] as const;

export const SEVERITY_LEVELS = [
  { value: 1, label: "Mild", detail: "Noticeable but manageable" },
  { value: 2, label: "Moderate", detail: "Significant impact on daily life" },
  { value: 3, label: "Severe", detail: "Serious impact; support needed" },
  { value: 4, label: "Critical", detail: "Extreme impact; immediate help needed" },
] as const;

export const DURATION_CHOICES = [
  { value: "one_time", label: "One time" },
  { value: "repeated_short", label: "Over days or weeks" },
  { value: "repeated_long", label: "Over months" },
  { value: "ongoing", label: "Still happening" },
  { value: "unknown", label: "Not sure" },
] as const;

export const ACTOR_CHOICES = [
  { value: "known_person", label: "Someone I know" },
  { value: "known_institution", label: "An institution or organisation" },
  { value: "stranger", label: "A stranger" },
  { value: "anonymized", label: "An anonymous person" },
  { value: "intimate_partner", label: "A current or former partner" },
  { value: "authority_figure", label: "An authority figure" },
  { value: "group", label: "A group of people" },
  { value: "other_actor", label: "Someone else" },
  { value: "not_sure", label: "Not sure / I would rather not say" },
] as const;

export const HARM_TYPES = ["psychological", "tangible", "other"] as const;

export type HarmType = (typeof HARM_TYPES)[number];

export function labelFor(
  choices: readonly { value: string | number; label: string }[],
  value: string | number | null | undefined,
): string {
  if (value === null || value === undefined) return "Not recorded";
  return choices.find((choice) => choice.value === value)?.label ?? String(value);
}

export function harmsByType(type: HarmType) {
  return HARM_CATEGORIES.filter((harm) => harm.type === type);
}
