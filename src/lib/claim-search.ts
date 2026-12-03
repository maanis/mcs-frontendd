import type { Claim } from "@/lib/mcs-model";

export function matchesQuery(claim: Claim, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [claim.id, claim.vehicleNo, claim.ownerName, claim.policyNo, claim.incidentLocation]
    .some((value) => value.toLowerCase().includes(q));
}
