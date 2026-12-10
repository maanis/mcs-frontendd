import { z } from "zod";

export type AppRole = "user" | "approver" | "admin";

/** Home page of each dashboard. */
export function workspaceHome(role: AppRole): string {
  if (role === "admin") return "/admin/dashboard";
  return role === "approver" ? "/approver/dashboard" : "/user/dashboard";
}
export type BackendRole = "USER" | "APPROVER" | "ADMIN";

/** Signed-in user, derived from the backend sign-in response (the JWT is stored separately). */
export type AuthSession = {
  email: string;
  name: string;
  /** Dashboard to show: USER -> "user", APPROVER -> "approver", ADMIN -> "admin". */
  role: AppRole;
  backendRole: BackendRole;
  approverLevel: number | null;
  location: string;
};
export type ClaimStatus = "Pending" | "Approved" | "Rejected";
export type ApprovalAction = "approved" | "rejected";

export type ClaimDocument = {
  name: string;
  type: string;
  size: number;
  category: "Driving Licence" | "RC Document" | "Vehicle Image";
  filePath?: string;
};

export type ApprovalRecord = {
  level: 1 | 2 | 3;
  action: ApprovalAction;
  actor: string;
  remarks: string;
  at: string;
};

export type Claim = {
  id: string;
  vehicleNo: string;
  rcNo: string;
  ownerName: string;
  contact: string;
  email: string;
  dlNo: string;
  policyNo: string;
  incidentDate: string;
  incidentDetails: string;
  incidentLocation: string;
  claimAmount: number;
  status: ClaimStatus;
  currentLevel: 1 | 2 | 3 | null;
  requiredApprovalCount: 1 | 2 | 3;
  submittedAt: string;
  documents: ClaimDocument[];
  approvals: ApprovalRecord[];
};

export type ApprovalLimits = {
  level1: number;
  level2: number;
};

export type ClaimFormValues = {
  vehicleNo: string;
  rcNo: string;
  ownerName: string;
  contact: string;
  email: string;
  dlNo: string;
  policyNo: string;
  incidentDate: string;
  incidentDetails: string;
  incidentLocation: string;
  claimAmount: number;
};

export const DEFAULT_LIMITS: ApprovalLimits = { level1: 25_000, level2: 50_000 };

const requiredText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be ${max} characters or fewer`);

export const claimFormSchema = z.object({
  vehicleNo: requiredText("Vehicle number", 16).regex(
    /^[A-Z]{2}\s?\d{1,2}\s?[A-Z]{0,3}\s?\d{4}$/i,
    "Enter a valid Indian vehicle number",
  ),
  rcNo: requiredText("RC number", 24),
  ownerName: requiredText("Owner name", 100),
  contact: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  email: z.string().trim().email("Enter a valid email address").max(255, "Email is too long"),
  dlNo: requiredText("Driving licence number", 24),
  policyNo: requiredText("Policy number", 32),
  incidentDate: z.string().min(1, "Incident date is required"),
  incidentDetails: requiredText("Incident details", 1000),
  incidentLocation: requiredText("Incident location", 160),
  claimAmount: z.coerce
    .number()
    .positive("Claim amount must be greater than ₹0")
    .max(100_000_000, "Claim amount is too large"),
});

export const signupSchema = z.object({
  name: requiredText("Name", 100)
    .min(2, "Enter your full name")
    .regex(/^[A-Za-z .'-]+$/, "Name can contain only letters, spaces and . ' -"),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .max(150, "Email must be 150 characters or fewer"),
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    .max(64, "Password must be 64 characters or fewer"),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
  city: requiredText("City", 150),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(255, "Email is too long"),
  password: z.string().min(1, "Password is required").max(64, "Password is too long"),
});

/** "Up to ₹25,000" / "₹25,001 – ₹50,000" / "Above ₹50,000" */
export function levelRangeLabel(level: 1 | 2 | 3, limits: ApprovalLimits): string {
  if (level === 1) return `Up to ${formatINR(limits.level1)}`;
  if (level === 2) return `${formatINR(limits.level1 + 1)} – ${formatINR(limits.level2)}`;
  return `Above ${formatINR(limits.level2)}`;
}

export function requiredApprovalCount(amount: number, limits: ApprovalLimits): 1 | 2 | 3 {
  if (amount <= limits.level1) return 1;
  if (amount <= limits.level2) return 2;
  return 3;
}

const owners = [
  "Aarav Mehta",
  "Ananya Iyer",
  "Rohan Shah",
  "Priya Nair",
  "Kabir Singh",
  "Ishita Rao",
  "Dev Malhotra",
  "Meera Joshi",
  "Arjun Kulkarni",
  "Sana Khan",
  "Nikhil Verma",
  "Kavya Reddy",
  "Aditya Patil",
  "Tara Desai",
  "Vikram Bose",
];
const vehicles = [
  "MH12AB4821",
  "KA03MN9012",
  "GJ01PQ7710",
  "TN09CD5534",
  "DL8CAF3098",
  "MH14KT6152",
  "UP16BR8420",
  "KL07DE2601",
  "MH02GX4836",
  "RJ14CV1907",
  "TS09EF7294",
  "KA05JK1386",
  "MH31LM9540",
  "HR26AZ4471",
  "WB06NP3218",
];
const locations = [
  "Baner Road, Pune",
  "Indiranagar, Bengaluru",
  "Navrangpura, Ahmedabad",
  "Adyar, Chennai",
  "Dwarka, New Delhi",
  "Kothrud, Pune",
  "Sector 62, Noida",
  "Kakkanad, Kochi",
  "Andheri East, Mumbai",
  "Vaishali Nagar, Jaipur",
  "Gachibowli, Hyderabad",
  "Jayanagar, Bengaluru",
  "Dharampeth, Nagpur",
  "Gurugram Sector 45",
  "Salt Lake, Kolkata",
];
const amounts = [
  18_400, 32_500, 74_800, 12_600, 1_24_000, 45_300, 58_900, 21_750, 88_400, 27_800, 1_42_500,
  39_600, 64_250, 16_900, 53_700,
];
const statuses: ClaimStatus[] = [
  "Pending",
  "Approved",
  "Pending",
  "Rejected",
  "Pending",
  "Approved",
  "Pending",
  "Approved",
  "Rejected",
  "Pending",
  "Approved",
  "Pending",
  "Approved",
  "Rejected",
  "Pending",
];
const pendingLevels: number[] = [1, 0, 2, 0, 3, 0, 2, 0, 0, 1, 0, 2, 0, 0, 1];
const rejectedLevels: number[] = [1, 0, 0, 1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 0];

function pad(value: number) {
  return String(value).padStart(4, "0");
}

export function createSeedClaims(): Claim[] {
  const submittedDates = [
    "2026-11-18",
    "2026-11-17",
    "2026-11-15",
    "2026-11-14",
    "2026-11-13",
    "2026-11-12",
    "2026-11-10",
    "2026-11-09",
    "2026-11-08",
    "2026-11-07",
    "2026-11-05",
    "2026-11-04",
    "2026-11-02",
    "2026-10-31",
    "2026-10-29",
  ];
  return owners.map((ownerName, index) => {
    const claimAmount = amounts[index] ?? 0;
    const requiredCount = requiredApprovalCount(claimAmount, DEFAULT_LIMITS);
    const status = statuses[index] ?? "Pending";
    const approvedBeforeDecision =
      status === "Approved"
        ? requiredCount
        : Math.min(pendingLevels[index] ?? 1, requiredCount - 1);
    const approvals: ApprovalRecord[] = [];
    for (let step = 1; step <= approvedBeforeDecision; step += 1) {
      approvals.push({
        level: step as 1 | 2 | 3,
        action: "approved",
        actor: ["Neha Kapoor", "Rahul Menon", "Siddharth Jain"][step - 1] ?? "Claims Approver",
        remarks:
          ["Documents verified", "Assessment reviewed", "Final approval granted"][step - 1] ??
          "Reviewed",
        at: `${submittedDates[index] ?? "2026-11-01"}T${String(10 + step).padStart(2, "0")}:20:00.000Z`,
      });
    }
    if (status === "Rejected") {
      const rejectedAt = Math.max(1, rejectedLevels[index] ?? 1) as 1 | 2 | 3;
      approvals.push({
        level: rejectedAt,
        action: "rejected",
        actor: "Neha Kapoor",
        remarks: "Incident evidence needs clarification before the claim can proceed.",
        at: `${submittedDates[index] ?? "2026-11-01"}T14:35:00.000Z`,
      });
    }
    const submittedAt = `${submittedDates[index] ?? "2026-11-01"}T08:30:00.000Z`;
    return {
      id: `MCS-2026-${pad(index + 1)}`,
      vehicleNo: vehicles[index] ?? "MH12AB4821",
      rcNo: `RC-MH-${String(210000 + index * 1831)}`,
      ownerName,
      contact: `98${String(20000000 + index * 31721).slice(0, 8)}`,
      email: `${ownerName.toLowerCase().replaceAll(" ", ".")}@mail.example`,
      dlNo: `MH${String(142000000 + index * 65129)}`,
      policyNo: `POL-MCS-${String(730000 + index * 9321)}`,
      incidentDate: submittedDates[index] ?? "2026-11-01",
      incidentDetails:
        [
          "Rear bumper and tail lamp were damaged in a low-speed collision.",
          "Vehicle sustained side panel damage while parked near the residence.",
          "Front end impact caused damage to the bonnet, grille and radiator.",
        ][index % 3] ?? "Vehicle damage reported and documented.",
      incidentLocation: locations[index] ?? "Pune, Maharashtra",
      claimAmount,
      status,
      currentLevel:
        status === "Pending" ? (Math.min(approvedBeforeDecision + 1, 3) as 1 | 2 | 3) : null,
      requiredApprovalCount: requiredCount,
      submittedAt,
      documents: [
        {
          name: `licence-${pad(index + 1)}.pdf`,
          type: "application/pdf",
          size: 282_000 + index * 730,
          category: "Driving Licence",
        },
        {
          name: `registration-${pad(index + 1)}.pdf`,
          type: "application/pdf",
          size: 416_000 + index * 850,
          category: "RC Document",
        },
        {
          name: `vehicle-${pad(index + 1)}-front.jpg`,
          type: "image/jpeg",
          size: 1_280_000 + index * 1_200,
          category: "Vehicle Image",
        },
        {
          name: `vehicle-${pad(index + 1)}-rear.jpg`,
          type: "image/jpeg",
          size: 1_410_000 + index * 1_450,
          category: "Vehicle Image",
        },
      ],
      approvals,
    };
  });
}

export function formatINR(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function requiredApprovalLabel(count: number) {
  return `L1${count > 1 ? ` → L2${count > 2 ? " → L3" : ""}` : ""}`;
}
