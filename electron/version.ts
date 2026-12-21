/**
 * Compares two SemVer strings (`X.Y.Z`) and returns true when `candidate` is strictly newer than `current`.
 */
export function isNewerSemver(candidate: string, current: string): boolean {
  const parse = (raw: string): [number, number, number] | null => {
    const match = /^v?(\d+)\.(\d+)\.(\d+)/i.exec(raw.trim());
    if (!match) return null;
    return [Number(match[1]), Number(match[2]), Number(match[3])];
  };

  const a = parse(candidate);
  const b = parse(current);
  if (!a || !b) return false;

  for (let i = 0; i < 3; i++) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return false;
}
