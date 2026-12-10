import type {
  AppRole,
  ApprovalRecord,
  AuthSession,
  Claim,
  ClaimDocument,
  ClaimStatus,
} from "@/lib/mcs-model";
import type { ApiClaim, ApiClaimStatus, ApiDocumentType, ApiUser } from "@/lib/api/types";

const CATEGORY: Record<ApiDocumentType, ClaimDocument["category"]> = {
  DL: "Driving Licence",
  RC: "RC Document",
  VEHICLE_IMAGE: "Vehicle Image",
};

function toStatus(status: ApiClaimStatus): ClaimStatus {
  if (status === "APPROVED") return "Approved";
  if (status === "REJECTED") return "Rejected";
  return "Pending"; // SUBMITTED / IN_REVIEW
}

/** Backend claim -> the Claim shape used by the existing screens. */
export function toClaim(api: ApiClaim): Claim {
  const status = toStatus(api.status);
  return {
    id: api.claimNumber,
    vehicleNo: api.vehicleNumber,
    rcNo: api.rcNumber,
    ownerName: api.personName,
    contact: api.contactNumber,
    email: api.email,
    dlNo: api.dlNumber,
    policyNo: api.policyNumber,
    incidentDate: api.incidentDate,
    incidentDetails: api.incidentDetails,
    incidentLocation: api.incidentLocation,
    claimAmount: Number(api.claimAmount),
    status,
    currentLevel: status === "Pending" ? (api.currentLevel ?? 1) : null,
    requiredApprovalCount: api.approvalLevelRequired,
    submittedAt: api.createdAt,
    documents: api.documents.map((d) => ({
      name: d.originalFileName,
      type: d.contentType,
      size: d.fileSize,
      category: CATEGORY[d.documentType],
      filePath: d.filePath,
    })),
    approvals: api.approvals.map((a): ApprovalRecord => ({
      level: a.level,
      action: a.action === "APPROVED" ? "approved" : "rejected",
      actor: a.approverName,
      remarks: a.remarks ?? "",
      at: a.decidedAt,
    })),
  };
}

/** USER -> "user", APPROVER -> "approver", ADMIN -> "admin" (one dashboard each). */
export function toAppRole(user: ApiUser): AppRole {
  if (user.role === "ADMIN") return "admin";
  return user.role === "APPROVER" ? "approver" : "user";
}

export function toSession(user: ApiUser): AuthSession {
  return {
    email: user.email,
    name: user.name,
    role: toAppRole(user),
    backendRole: user.role,
    approverLevel: user.approverLevel,
    location: user.location,
  };
}
