import { NextResponse } from "next/server";

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

const clients = [
  {
    id: "cl-10001",
    clientName: "Amir",
    panNumber: "ABCDM1234K",
    dob: "20-10-1985",
    ay: "2024-25",
    statusLabel: "Onboarding completed",
    statusVariant: "success" as const,
    remarks: "Onboarding completed successfully.",
    onboardDate: "20-03-2025",
    updatedDate: "22-03-2025"
  },
  {
    id: "cl-10002",
    clientName: "Sanjai",
    panNumber: "XYZAS567BL",
    dob: "10-10-1985",
    ay: "2023-24",
    statusLabel: "Onboarding in progress",
    statusVariant: "warning" as const,
    remarks: "Waiting for client confirmation.",
    onboardDate: "11-02-2025",
    updatedDate: "28-02-2025"
  },
  {
    id: "cl-10003",
    clientName: "Shalili",
    panNumber: "PQRRIO9012M",
    dob: "10-02-1988",
    ay: "2022-23",
    statusLabel: "Signed copy sent",
    statusVariant: "secondary" as const,
    remarks: "Signed documents dispatched.",
    onboardDate: "17-01-2025",
    updatedDate: "-"
  },
  {
    id: "cl-10004",
    clientName: "Guru",
    panNumber: "LMNOP3456N",
    dob: "21-10-1986",
    ay: "2024-25",
    statusLabel: "Onboarding completed",
    statusVariant: "success" as const,
    remarks: "Completed and ready for filing.",
    onboardDate: "01-12-2024",
    updatedDate: "-"
  },
  {
    id: "cl-10005",
    clientName: "Ravi",
    panNumber: "QWERT5678P",
    dob: "02-05-1979",
    ay: "2024-25",
    statusLabel: "Data pending with client",
    statusVariant: "secondary" as const,
    remarks: "Additional documents required.",
    onboardDate: "12-11-2024",
    updatedDate: "18-11-2024"
  },
  {
    id: "cl-10006",
    clientName: "Neha",
    panNumber: "TYUIO9012B",
    dob: "15-08-1990",
    ay: "2023-24",
    statusLabel: "Draft preparation (WIP)",
    statusVariant: "warning" as const,
    remarks: "Draft in progress.",
    onboardDate: "05-09-2024",
    updatedDate: "11-09-2024"
  },
  {
    id: "cl-10007",
    clientName: "Kabir",
    panNumber: "ASDFH2345J",
    dob: "01-01-1982",
    ay: "2022-23",
    statusLabel: "Proceed to file",
    statusVariant: "secondary" as const,
    remarks: "Ready for filing workflow.",
    onboardDate: "20-06-2024",
    updatedDate: "22-06-2024"
  },
  {
    id: "cl-10008",
    clientName: "Meera",
    panNumber: "ZXCVA1234Q",
    dob: "09-03-1987",
    ay: "2024-25",
    statusLabel: "Filing in progress",
    statusVariant: "warning" as const,
    remarks: "Filing submission underway.",
    onboardDate: daysAgo(40),
    updatedDate: daysAgo(10)
  }
];

export async function GET() {
  return NextResponse.json({ rows: clients }, { status: 200 });
}

