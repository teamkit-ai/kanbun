const PALETTE = [
  "#85B7EB", "#5DCAA5", "#AFA9EC", "#EF9F27", "#ED93B1",
  "#F0997B", "#97C459", "#C0DD97", "#E6D47A", "#C1C1E0",
  "#9AD4C2", "#E8B48B",
] as const;

/** Stable hash → palette index so a given runId always gets the same color. */
export function colorFor(runId: string): string {
  let h = 0;
  for (let i = 0; i < runId.length; i++) {
    h = (h * 31 + runId.charCodeAt(i)) | 0;
  }
  return PALETTE[Math.abs(h) % PALETTE.length]!;
}
