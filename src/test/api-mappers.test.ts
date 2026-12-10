import { describe, expect, it } from "vitest";

import { toClaim, toSession } from "@/lib/api/mappers";
import type { ApiClaim, ApiUser } from "@/lib/api/types";

const apiClaim: ApiClaim = {
  id: 1,
  claimNumber: "MCS-20261204-48213",
  status: "SUBMITTED",
  approvalLevelRequired: 2,
  currentLevel: 2,
  vehicleNumber: "TS09AB1234",
  rcNumber: "RC123456",
  personName: "Ravi Kumar",
  contactNumber: "9876543210",
  email: "ravi@example.com",
  dlNumber: "DL1420110012345",
  policyNumber: "POL/2026/0001",
  incidentDate: "2026-12-01",
  incidentDetails: "Rear-ended at a signal",
  incidentLocation: "Madhapur, Hyderabad",
  claimAmount: 40000,
  documents: [
    {
      id: 1,
      documentType: "DL",
      originalFileName: "dl.pdf",
      contentType: "application/pdf",
      fileSize: 10,
      filePath: "a/b.pdf",
    },
    {
      id: 2,
      documentType: "VEHICLE_IMAGE",
      originalFileName: "f.jpg",
      contentType: "image/jpeg",
      fileSize: 20,
      filePath: "a/c.jpg",
    },
  ],
  approvals: [
    {
      level: 1,
      action: "APPROVED",
      approverName: "Anita Rao",
      approverEmail: "l1@example.com",
      remarks: "Verified",
      decidedAt: "2026-12-04T11:05:00",
    },
  ],
  raisedBy: { id: 2, name: "Ravi Kumar", email: "ravi@example.com" },
  createdAt: "2026-12-04T10:20:00.123",
  updatedAt: "2026-12-04T10:20:00.123",
};

describe("api mappers", () => {
  it("maps a backend claim to the UI claim", () => {
    const claim = toClaim(apiClaim);
    expect(claim.id).toBe("MCS-20261204-48213");
    expect(claim.status).toBe("Pending");
    expect(claim.currentLevel).toBe(2);
    expect(claim.approvals).toEqual([
      {
        level: 1,
        action: "approved",
        actor: "Anita Rao",
        remarks: "Verified",
        at: "2026-12-04T11:05:00",
      },
    ]);
    expect(claim.requiredApprovalCount).toBe(2);
    expect(claim.documents.map((d) => d.category)).toEqual(["Driving Licence", "Vehicle Image"]);
    expect(claim.documents[1].filePath).toBe("a/c.jpg");
  });

  it("gives each backend role its own dashboard", () => {
    const base: ApiUser = {
      id: 1,
      name: "A",
      email: "a@x.com",
      phone: "9876543210",
      location: "Pune",
      role: "USER",
      approverLevel: null,
    };
    expect(toSession(base).role).toBe("user");
    expect(toSession({ ...base, role: "ADMIN" }).role).toBe("admin");
    expect(toSession({ ...base, role: "APPROVER", approverLevel: 1 }).role).toBe("approver");
    expect(toSession({ ...base, role: "APPROVER", approverLevel: 2 }).approverLevel).toBe(2);
  });
});
