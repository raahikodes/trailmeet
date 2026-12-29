/** Compare dotted numeric versions such as "0.2.0" and "v0.10.1". */
export function parseVersion(value: string): number[] {
  const clean = String(value ?? "").trim().replace(/^v/i, "").split(/[+-]/)[0] ?? "";
  return clean.split(".").map((part) => {
    const n = parseInt(part, 10);
    return Number.isFinite(n) ? n : 0;
  });
}

export function isNewerVersion(latest: string, current: string): boolean {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x !== y) return x > y;
  }
  return false;
}
