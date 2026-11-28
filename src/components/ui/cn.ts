/** Tiny class-name joiner. Keeps the component library dependency-free. */
export function cn(
  ...parts: Array<string | false | null | undefined>
): string {
  return parts.filter(Boolean).join(" ");
}
