// Shared building blocks for every DTO (Data Transfer Object).
// Field names are camelCase in the API and snake_case in PostgreSQL (mapped automatically).
import { z } from "zod";

export const Id = z.uuid();
export const Timestamp = z.iso.datetime({ offset: true });
export const DateOnly = z.iso.date();
export const TimeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, "Use HH:MM");
export const Money = z.number().nonnegative().multipleOf(0.01);
export const Currency = z.string().length(3).default("ZAR");
export const Text = (max = 2000) => z.string().trim().max(max);

// Enums (identical to the PostgreSQL enum types in database/schema.sql)
export const UserRole = z.enum(["member", "nurse", "admin"]);
export const AppLanguage = z.enum(["zu", "xh", "sn", "en", "af"]);
export const SexAtBirth = z.enum(["female", "male"]);
export const Diabetes = z.enum(["no", "type1", "type2"]);
export const AddressKind = z.enum(["home", "delivery", "other"]);
export const MapProvider = z.enum(["google", "osm", "manual"]);
export const PlanTier = z.enum(["essential", "advanced", "complete"]);
export const MembershipStatus = z.enum(["active", "cancelled"]);
export const PaymentMethodKind = z.enum(["apple_pay", "google_pay", "card", "paypal"]);
export const CardType = z.enum(["credit", "debit"]);
export const PaymentStatus = z.enum(["pending", "paid", "failed", "cancelled"]);
export const VerificationStatus = z.enum(["verified", "review"]);
export const VitalsSource = z.enum(["vivascore"]);
export const FindingSeverity = z.enum(["none", "mild", "moderate", "notable"]);
export const VivaScoreEnvironment = z.enum(["uat", "production"]);
export const ChatRole = z.enum(["agent", "member"]);
export const TriageUrgency = z.enum(["routine", "soon", "urgent"]);
export const SessionStatus = z.enum(["active", "completed"]);
export const ConsultationStatus = z.enum(["scheduled", "live", "completed", "cancelled"]);
export const MessageSenderRole = z.enum(["member", "nurse"]);
export const ReferralType = z.enum(["gp", "clinic", "hospital", "specialist", "other"]);
export const ReferralUrgency = z.enum(["today", "week", "routine"]);
export const PrescriptionStatus = z.enum(["issued", "confirmed"]);
export const DoseStatus = z.enum(["taken", "skipped"]);
export const ConsentType = z.enum(["health_data", "face_scan", "terms", "privacy", "marketing_sms", "wearable_data"]);
export const DataRequestType = z.enum(["export", "delete"]);
export const DataRequestStatus = z.enum(["open", "in_progress", "done", "rejected"]);

/** Columns every table has; added to every response DTO. */
export const Audit = { id: Id, createdAt: Timestamp, updatedAt: Timestamp };

/** Standard paged list response. */
export const Page = <T extends z.ZodType>(item: T) =>
  z.object({ data: z.array(item), total: z.number().int(), limit: z.number().int(), offset: z.number().int() });

export const ErrorDto = z.object({
  error: z.object({ code: z.string(), message: z.string(), details: z.unknown().optional() }),
});
