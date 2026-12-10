/** Shapes returned / accepted by the MCS Spring Boot backend. */

export type ApiRole = "USER" | "APPROVER" | "ADMIN";

export type ApiUser = {
  id: number;
  name: string;
  email: string;
  phone: string;
  location: string;
  role: ApiRole;
  approverLevel: number | null;
};

export type SignupPayload = {
  name: string;
  email: string;
  password: string;
  phone: string;
  location: string;
};

export type SigninPayload = { email: string; password: string };

export type SignupResponse = { message: string; user: ApiUser };

export type AuthResponse = {
  token: string;
  tokenType: "Bearer";
  expiresInSeconds: number;
  user: ApiUser;
};

export type MessageResponse = { message: string };

export type ApiDocumentType = "DL" | "RC" | "VEHICLE_IMAGE";

export type ApiClaimDocument = {
  id: number;
  documentType: ApiDocumentType;
  originalFileName: string;
  contentType: string;
  fileSize: number;
  /** Relative to the backend upload folder, e.g. MCS-20261204-48213/uuid.jpg */
  filePath: string;
};

export type ApiClaimStatus = "SUBMITTED" | "IN_REVIEW" | "APPROVED" | "REJECTED";

export type ApiApproval = {
  level: 1 | 2 | 3;
  action: "APPROVED" | "REJECTED";
  approverName: string;
  approverEmail: string;
  remarks: string | null;
  decidedAt: string;
};

export type ApiClaim = {
  id: number;
  claimNumber: string;
  status: ApiClaimStatus;
  approvalLevelRequired: 1 | 2 | 3;
  /** Level the claim is waiting on; null once APPROVED / REJECTED. */
  currentLevel: 1 | 2 | 3 | null;
  vehicleNumber: string;
  rcNumber: string;
  personName: string;
  contactNumber: string;
  email: string;
  dlNumber: string;
  policyNumber: string;
  incidentDate: string;
  incidentDetails: string;
  incidentLocation: string;
  claimAmount: number;
  documents: ApiClaimDocument[];
  approvals: ApiApproval[];
  raisedBy: { id: number; name: string; email: string };
  createdAt: string;
  updatedAt: string;
};

export type RegisterApproverPayload = SignupPayload & { level: 1 | 2 | 3 };

export type DecisionPayload = { action: "APPROVED" | "REJECTED"; remarks: string };
