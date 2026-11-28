import {
  concealmentConfig,
  findingSeverityConfig,
  flagConfig,
  moderationConfig,
  statusConfig,
} from "@/lib/constants";
import { INCIDENT_CLASSIFICATIONS, PLATFORM_CATEGORIES, SEVERITY_LEVELS } from "@/lib/taxonomy";

export type FilterOption = { value: string; label: string };

export function optionsFromConfig<T extends string>(config: Record<T, { label: string }>): FilterOption[] {
  return (Object.keys(config) as T[]).map((value) => ({ value, label: config[value].label }));
}

export const statusOptions = optionsFromConfig(statusConfig);
export const concealmentOptions = optionsFromConfig(concealmentConfig);
export const moderationOptions = optionsFromConfig(moderationConfig);
export const flagOptions = optionsFromConfig(flagConfig);
export const findingSeverityOptions = optionsFromConfig(findingSeverityConfig);

export const classificationOptions: FilterOption[] = INCIDENT_CLASSIFICATIONS.map(({ value, label }) => ({
  value,
  label,
}));

export const platformOptions: FilterOption[] = PLATFORM_CATEGORIES.map(({ value, label }) => ({ value, label }));

export const incidentSeverityOptions: FilterOption[] = SEVERITY_LEVELS.map(({ value, label }) => ({
  value: String(value),
  label,
}));

export const booleanOptions: FilterOption[] = [
  { value: "true", label: "Yes" },
  { value: "false", label: "No" },
];
