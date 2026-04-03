import type { TdsReconciliation, TdsReconciliationRow, UploadKind } from "@/store/useOnboardingStore";
import type { FormUpload } from "@/store/useOnboardingStore";

type UploadTdsDerived = {
  tdsTotal: number;
  quarters: Array<{ quarter: string; amount: number }>;
};

function safeNumber(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function buildTdsReconciliation({
  form26as,
  tis
}: {
  form26as: FormUpload | undefined;
  tis: FormUpload | undefined;
}): TdsReconciliation {
  const formDerived = (form26as?.derived as any)?.tds as UploadTdsDerived | undefined;
  const tisDerived = (tis?.derived as any)?.tds as UploadTdsDerived | undefined;

  const totalTds26as = formDerived?.tdsTotal ? safeNumber(formDerived.tdsTotal) : 0;
  const totalTdsAis = tisDerived?.tdsTotal ? safeNumber(tisDerived.tdsTotal) : 0;

  const quarterSet = new Set<string>();
  for (const q of formDerived?.quarters ?? []) quarterSet.add(q.quarter);
  for (const q of tisDerived?.quarters ?? []) quarterSet.add(q.quarter);

  const orderedQuarters = ["Q1", "Q2", "Q3", "Q4"].filter((q) => quarterSet.has(q));
  const rows: TdsReconciliationRow[] = orderedQuarters.map((q) => {
    const books = safeNumber((formDerived?.quarters ?? []).find((x) => x.quarter === q)?.amount);
    const ais = safeNumber((tisDerived?.quarters ?? []).find((x) => x.quarter === q)?.amount);
    const difference = books - ais;
    const status: TdsReconciliationRow["status"] =
      books === 0 && ais === 0
        ? "Pending"
        : difference === 0
          ? "Matched"
          : "Mismatch";
    return {
      quarter: q,
      form26Q: books,
      tdsBooks: books,
      aisRecord: ais,
      difference,
      status
    };
  });

  const netVariance = totalTds26as - totalTdsAis;
  const requiresAudit = rows.some((r) => r.status === "Mismatch") || netVariance !== 0;

  return {
    totalTds26as,
    totalTdsAis,
    netVariance,
    requiresAudit,
    rows
  };
}

