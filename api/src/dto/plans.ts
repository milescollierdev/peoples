// DTOs: plans, memberships and payments
import { z } from "zod";
import * as C from "./common.js";

// ---- health_plan (+ health_plan_feature as an ordered list of strings) ----
export const PlanCreateDto = z.object({
  name: C.Text(80).min(2),
  tier: C.PlanTier,
  tagline: C.Text(200).optional(),
  priceMonthly: C.Money,
  currency: C.Currency,
  includesScan: z.boolean().default(true),
  includesSymptomAgent: z.boolean().default(true),
  includesVideoConsult: z.boolean().default(false),
  includesDelivery: z.boolean().default(false),
  consultCredits: z.number().int().min(0).default(0),
  highlighted: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
  features: z.array(C.Text(200).min(1)).max(20).default([]),
});
export const PlanUpdateDto = PlanCreateDto.partial();
export const PlanDto = PlanCreateDto.extend(C.Audit);

// ---- membership ----
export const MembershipCreateDto = z.object({
  userId: C.Id.optional(), // members: always themselves
  planId: C.Id,
});
export const MembershipUpdateDto = z.object({
  status: C.MembershipStatus.optional(),
  nextBillingOn: C.DateOnly.optional(),
  consultCredits: z.number().int().min(0).optional(),
});
export const MembershipDto = z.object({
  ...C.Audit,
  userId: C.Id, planId: C.Id, planName: z.string(), tier: C.PlanTier,
  priceMonthly: z.number(), currency: z.string(), status: C.MembershipStatus,
  memberNumber: z.string().nullable(), startedOn: C.DateOnly, nextBillingOn: C.DateOnly.nullable(),
  consultCredits: z.number().int(),
});

// ---- payment_method (tokenised details only, never a full card number) ----
export const PaymentMethodCreateDto = z.object({
  kind: C.PaymentMethodKind,
  label: C.Text(80).optional(),
  cardType: C.CardType.optional(),
  brand: C.Text(30).optional(),
  last4: z.string().regex(/^[0-9]{4}$/).optional(),
  holder: C.Text(120).optional(),
  isDefault: z.boolean().default(false),
});
export const PaymentMethodUpdateDto = PaymentMethodCreateDto.pick({ label: true, isDefault: true }).partial();
export const PaymentMethodDto = PaymentMethodCreateDto.extend({ ...C.Audit, userId: C.Id });

// ---- payment_intent (created and updated by the server / PayFast notifications) ----
export const PaymentIntentDto = z.object({
  ...C.Audit,
  userId: C.Id, planId: C.Id, amount: z.number(), currency: z.string(), status: C.PaymentStatus,
  pfPaymentId: z.string().nullable(), paidAt: C.Timestamp.nullable(),
});
