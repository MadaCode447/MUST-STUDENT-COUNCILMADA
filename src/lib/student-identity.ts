/** Compare official student names without depending on surname/given-name order. */
export function sameStudentName(a: string, b: string): boolean {
  const normalise = (value: string) => value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .sort()
    .join(" ");
  return !!a.trim() && !!b.trim() && normalise(a) === normalise(b);
}
