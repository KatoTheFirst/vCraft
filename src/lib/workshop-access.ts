// What a workshop may do at each moderation level. Every check of the level goes
// through these names, so a new level is decided in this file only.
import type { Approval } from "@prisma/client";

type Capability = (approval: Approval) => boolean;
// Page, products, trace and map are visible to everyone.
export const publicApprovals: Approval[] = ["APPROVED", "RESTRICTED"];
// May produce and deliver the orders it already has, and keep its records.
export const fulfilApprovals: Approval[] = ["APPROVED", "RESTRICTED"];
export const isPublic: Capability = (a) => publicApprovals.includes(a);
export const canFulfil: Capability = (a) => fulfilApprovals.includes(a);
// May be invited, bid, be chosen and publish new products.
export const takingApprovals: Approval[] = ["APPROVED"];
export const canTakeOrders: Capability = (a) => takingApprovals.includes(a);
// May sign in to the workshop area and edit its profile.
export const canManage: Capability = (a) => a === "PENDING" || canFulfil(a);
