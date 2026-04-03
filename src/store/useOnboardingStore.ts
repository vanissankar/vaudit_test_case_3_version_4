"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type OnboardingStep = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type UploadedFile = {
  name: string;
  size: number;
  type: string;
  lastModified: number;
  uploadedAt: string;
};

export type UploadStatus = "pending" | "uploading" | "completed" | "error";

export type FormUpload = {
  status: UploadStatus;
  progress: number; // 0..100
  file: UploadedFile | null;
  // Derived data produced by the mock processing pipeline.
  derived?: Record<string, unknown>;
  errorMessage?: string;
};

export type ClientDetails = {
  panNumber: string;
  dateOfBirth: string; // yyyy-mm-dd
  proprietaryConcernName: string;
  clientNameAsPerPan: string;
  assessmentYear: string;
  financialYear: string; // derived, read-only
};

export type TdsReconciliationRow = {
  quarter: string;
  form26Q: number;
  tdsBooks: number;
  aisRecord: number;
  difference: number;
  status: "Matched" | "Mismatch" | "Pending";
};

export type TdsReconciliation = {
  totalTds26as: number;
  totalTdsAis: number;
  netVariance: number;
  requiresAudit: boolean;
  rows: TdsReconciliationRow[];
};

export type BankFinancialHighlights = {
  rowId: string;
  bankName: string;
  accNo: string;
  totalCredits: number | null;
  totalDebits: number | null;
  closingBalance: number | null;
  status: string;
  sourceFile: string | null;
  sourceFiles: string[] | null;
};

export type BankDetails = {
  uploads: Array<FormUpload & { uploadId: string }>;
  supportedFormats: string[];
  highlights: BankFinancialHighlights[];
  extractStatus: "idle" | "extracting" | "ready" | "error";
  summaryStatus: "idle" | "generating" | "ready" | "error";
  lastExtractSource: "python" | "mock" | null;
  pythonJobId: string | null;
};

export type BusinessExpenseItem = {
  id: string;
  label: string;
  amount: number | "";
};

export type LoanType = "Home Loan" | "Business Loan" | "Other";

export type LoanCategory = "Housing" | "Enterprise" | "Working Capital" | "Other";

export type LoanDetailsItem = {
  id: string;
  typeOfLoan: LoanType;
  category: LoanCategory;
  providerName: string;
  loanAmount: number | "";
  startMonth: string; // yyyy-mm
  emiAmount: number | "";
  interestRate: number | ""; // annual %
  outstandingBalance: number | "";
  loanTenureMonths: number | ""; // store in months to avoid confusion
  file: UploadedFile | null;
};

export type AmortisationRow = {
  month: string; // yyyy-mm
  emi: number;
  principalPaid: number;
  interestPaid: number;
  closingBalance: number;
};

export type AmortisationSummary = {
  homeLoan: { totalOutstanding: number; interest: number; principal: number };
  businessLoan: { totalOutstanding: number; interest: number; principal: number };
  rows: AmortisationRow[];
};

export type OnboardingSubmission = {
  declarationAccepted: boolean;
  submittedAt: string | null;
};

export type ClientOnboardingState = {
  step: OnboardingStep;
  clientDetails: ClientDetails;
  uploads: {
    form26as: FormUpload;
    tis: FormUpload;
  };
  tdsReconciliation: TdsReconciliation;
  bankDetails: BankDetails;
  businessExpenses: {
    items: BusinessExpenseItem[];
  };
  loanDetails: {
    hasLoans: "yes" | "no";
    loans: LoanDetailsItem[];
  };
  amortisation: AmortisationSummary;
  submission: OnboardingSubmission;
};

export type DashboardActivityRow = {
  id: string;
  clientName: string;
  panNumber: string;
  dob: string;
  ay: string;
  statusLabel: string;
  statusVariant: "success" | "warning" | "danger" | "secondary";
  remarks: string;
  onboardDate: string;
  updatedDate: string;
};

function defaultClientDetails(): ClientDetails {
  const assessmentYear = "2025-26";
  const start = Number(assessmentYear.split("-")[0]);
  const fyStart = start - 1;
  return {
    panNumber: "",
    dateOfBirth: "",
    proprietaryConcernName: "",
    clientNameAsPerPan: "",
    assessmentYear,
    financialYear: `${fyStart}-${String(start).slice(-2)}`
  };
}

function createBlankTdsReconciliation(): TdsReconciliation {
  return {
    totalTds26as: 0,
    totalTdsAis: 0,
    netVariance: 0,
    requiresAudit: false,
    rows: []
  };
}

function createDefaultState(): ClientOnboardingState {
  return {
    step: 1,
    clientDetails: defaultClientDetails(),
    uploads: {
      form26as: { status: "pending", progress: 0, file: null },
      tis: { status: "pending", progress: 0, file: null }
    },
    tdsReconciliation: createBlankTdsReconciliation(),
    bankDetails: {
      uploads: [],
      supportedFormats: [
        "application/pdf",
        "application/octet-stream"
      ],
      highlights: [],
      extractStatus: "idle",
      summaryStatus: "idle",
      lastExtractSource: null,
      pythonJobId: null
    },
    businessExpenses: {
      items: [
        { id: "rent-rates", label: "Rent & Rates", amount: "" },
        { id: "salaries-wages", label: "Salaries & Wages", amount: "" },
        { id: "electricity-water", label: "Electricity & Water Charges", amount: "" }
      ]
    },
    loanDetails: {
      hasLoans: "no",
      loans: []
    },
    amortisation: {
      homeLoan: { totalOutstanding: 0, interest: 0, principal: 0 },
      businessLoan: { totalOutstanding: 0, interest: 0, principal: 0 },
      rows: []
    },
    submission: {
      declarationAccepted: false,
      submittedAt: null
    }
  };
}

function ensureStepForOverview(clientId: string) {
  if (clientId.toLowerCase() === "overview") return 0 as OnboardingStep;
  return 1 as OnboardingStep;
}

type StoreState = {
  byClientId: Record<string, ClientOnboardingState>;
  dashboardActivity: DashboardActivityRow[];
  activeClientId: string | null;
  getOrCreateClient: (clientId: string) => ClientOnboardingState;
  setStep: (clientId: string, step: OnboardingStep) => void;
  setActiveClientId: (clientId: string) => void;
  resetClient: (clientId: string) => void;
};

export const useOnboardingStore = create<StoreState>()(
  persist(
    (set, get) => ({
      byClientId: {},
      dashboardActivity: [],
      activeClientId: null,
      getOrCreateClient: (clientId) => {
        const current = get().byClientId[clientId];
        if (current) return current;
        const next = createDefaultState();
        next.step = ensureStepForOverview(clientId);
        return next;
      },
      setActiveClientId: (clientId) => set({ activeClientId: clientId }),
      setStep: (clientId, step) => {
        const current = get().byClientId[clientId] ?? createDefaultState();
        const next = { ...current, step };
        set((s) => ({
          byClientId: {
            ...s.byClientId,
            [clientId]: next
          }
        }));
      },
      resetClient: (clientId) => {
        const next = createDefaultState();
        next.step = ensureStepForOverview(clientId);
        set((s) => ({ byClientId: { ...s.byClientId, [clientId]: next } }));
      }
    }),
    {
      name: "vaudit-onboarding",
      version: 2,
      migrate: (persisted: any, fromVersion: number) => {
        if (!persisted || typeof persisted !== "object") return persisted;
        if (fromVersion >= 2) return persisted;

        const byClientId = persisted.byClientId ?? {};
        const nextByClientId: Record<string, any> = {};

        for (const [clientId, state] of Object.entries(byClientId)) {
          const s: any = state ?? {};
          const bankDetails: any = s.bankDetails ?? {};

          // v1 had bankDetails.upload (single). v2 uses bankDetails.uploads[].
          let uploads: any[] = [];
          if (Array.isArray(bankDetails.uploads)) {
            uploads = bankDetails.uploads;
          } else if (bankDetails.upload) {
            uploads = [
              {
                uploadId: `migrated-${Date.now()}`,
                status: bankDetails.upload.status ?? "completed",
                progress: bankDetails.upload.progress ?? 100,
                file: bankDetails.upload.file ?? null,
                derived: bankDetails.upload.derived
              }
            ];
          }

          const supportedFormats =
            Array.isArray(bankDetails.supportedFormats) && bankDetails.supportedFormats.length
              ? bankDetails.supportedFormats
              : ["application/pdf", "application/octet-stream"];

          nextByClientId[clientId] = {
            ...s,
            bankDetails: {
              uploads,
              supportedFormats,
              highlights: Array.isArray(bankDetails.highlights)
                ? bankDetails.highlights.map((h: any) => ({
                    rowId: h.rowId ?? `${h.accNo ?? "row"}:${Math.random().toString(16).slice(2)}`,
                    bankName: h.bankName ?? "",
                    accNo: h.accNo ?? "",
                    totalCredits: typeof h.totalCredits === "number" ? h.totalCredits : h.totalCredits ?? null,
                    totalDebits: typeof h.totalDebits === "number" ? h.totalDebits : h.totalDebits ?? null,
                    closingBalance: typeof h.closingBalance === "number" ? h.closingBalance : h.closingBalance ?? null,
                    status: h.status ?? "Processed",
                            sourceFile: h.sourceFile ?? null,
                            sourceFiles: Array.isArray(h.sourceFiles) ? h.sourceFiles : null
                  }))
                : [],
              extractStatus: bankDetails.extractStatus ?? "idle",
              summaryStatus: bankDetails.summaryStatus ?? "idle",
              lastExtractSource: bankDetails.lastExtractSource ?? null,
              pythonJobId: bankDetails.pythonJobId ?? null
            }
          };
        }

        return {
          ...persisted,
          byClientId: nextByClientId
        };
      }
    }
  )
);

