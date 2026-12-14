// Reading a typed result. No imports, so it can be tested outside Deno: node --experimental-strip-types test.ts
// (The tests themselves come from the club diary sheet: see ../diary-sheet-publish/parse.ts.)
export const tidy = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();

/** "3:12" → 192 for m:ss; plain numbers otherwise. null if it isn't a number. A comma works as the decimal point. */
export function readValue(raw: unknown, unit: string): number | null {
  const s = tidy(raw).replace(",", ".");
  if (!s) return null;
  if (unit === "m:ss") {
    const m = s.match(/^(\d{1,3}):([0-5]?\d(?:\.\d+)?)$/);
    if (m) return +m[1] * 60 + +m[2];
    return /^\d+(\.\d+)?$/.test(s) ? +s : null;   // plain seconds also accepted
  }
  return /^-?\d+(\.\d+)?$/.test(s) ? +s : null;
}
