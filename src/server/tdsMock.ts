function hashToInt(input: string) {
  // Small deterministic hash for stable mock data.
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function quarterDistribution(seed: number) {
  const base = seed % 9000;
  const q1 = 5000 + (base % 1200);
  const q2 = 4800 + ((base * 3) % 1100);
  const q3 = 5200 + ((base * 7) % 900);
  const q4 = 5300 + ((base * 11) % 1000);
  return { Q1: q1, Q2: q2, Q3: q3, Q4: q4 };
}

export function deriveTdsFromFile(kind: "form26as" | "tis", fileName: string, fileSize: number) {
  const seed = hashToInt(`${kind}:${fileName}:${fileSize}`);
  const dist = quarterDistribution(seed);
  const factor = kind === "form26as" ? 1.0 : 0.98;

  const quarters = Object.entries(dist).map(([quarter, amount]) => ({
    quarter,
    amount: Math.round(amount * factor)
  }));

  const tdsTotal = quarters.reduce((sum, q) => sum + q.amount, 0);

  // Add a deterministic mismatch for realism.
  if (kind === "tis") {
    const mismatchIndex = seed % 4; // 0..3 => pick one quarter
    const targetQuarter = ["Q1", "Q2", "Q3", "Q4"][mismatchIndex];
    const adj = seed % 2 === 0 ? -350 : 350;
    const idx = quarters.findIndex((q) => q.quarter === targetQuarter);
    if (idx >= 0) quarters[idx] = { ...quarters[idx], amount: Math.max(0, quarters[idx].amount + adj) };
  }

  return { tdsTotal, quarters };
}

