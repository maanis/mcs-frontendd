import { claimFormSchema, type ClaimFormValues } from "@/lib/mcs-model";

export const IMPORT_COLUMNS = [
  "Vehicle No", "RC No", "Owner Name", "Contact", "Email", "DL No",
  "Policy No", "Incident Date", "Incident Details", "Incident Location", "Claim Amount",
] as const;

const KEY_MAP: Record<(typeof IMPORT_COLUMNS)[number], keyof ClaimFormValues> = {
  "Vehicle No": "vehicleNo",
  "RC No": "rcNo",
  "Owner Name": "ownerName",
  Contact: "contact",
  Email: "email",
  "DL No": "dlNo",
  "Policy No": "policyNo",
  "Incident Date": "incidentDate",
  "Incident Details": "incidentDetails",
  "Incident Location": "incidentLocation",
  "Claim Amount": "claimAmount",
};

export type ImportRow = {
  row: number;
  values?: ClaimFormValues;
  errors: string[];
};

function normalise(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

/** Parse the first sheet of an .xlsx/.xls/.csv file into validated claim rows. */
export async function parseClaimsWorkbook(file: File): Promise<ImportRow[]> {
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
  const sheetName = workbook.SheetNames[0];
  const sheet = sheetName ? workbook.Sheets[sheetName] : undefined;
  if (!sheet) return [];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  return rows.map((raw, index) => {
    const candidate: Record<string, string> = {};
    for (const column of IMPORT_COLUMNS) {
      candidate[KEY_MAP[column]] = normalise(raw[column]);
    }
    const parsed = claimFormSchema.safeParse(candidate);
    if (parsed.success) return { row: index + 2, values: parsed.data as ClaimFormValues, errors: [] };
    return { row: index + 2, errors: parsed.error.issues.map((issue) => issue.message) };
  });
}

export async function downloadImportTemplate() {
  const XLSX = await import("xlsx");
  const sample = [{
    "Vehicle No": "MH12AB4821", "RC No": "RC-MH-210000", "Owner Name": "Aarav Mehta",
    Contact: "9820000000", Email: "aarav@example.com", "DL No": "MH142000000",
    "Policy No": "POL-MCS-730000", "Incident Date": "2026-11-18",
    "Incident Details": "Rear bumper damaged in a low-speed collision.",
    "Incident Location": "Baner Road, Pune", "Claim Amount": 18400,
  }];
  const sheet = XLSX.utils.json_to_sheet(sample, { header: [...IMPORT_COLUMNS] });
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Claims");
  XLSX.writeFile(book, "mcs-claims-template.xlsx");
}
