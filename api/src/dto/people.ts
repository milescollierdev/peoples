// DTOs: people and access (app_user, member_profile, address, staff_member, staff_shift)
import { z } from "zod";
import * as C from "./common.js";

// ---- app_user ----
export const UserCreateDto = z.object({
  email: z.email(),
  fullName: C.Text(120).optional(),
  role: C.UserRole.default("member"),
  preferredLanguage: C.AppLanguage.default("en"),
});
export const UserUpdateDto = UserCreateDto.partial();
export const UserDto = UserCreateDto.extend(C.Audit);

// ---- member_profile (1:1 with app_user; managed through /me/profile) ----
export const MemberProfileUpsertDto = z.object({
  phone: z.string().regex(/^\+?[0-9 ]{9,15}$/, "Enter a valid phone number").optional(),
  idNumber: z.string().regex(/^[0-9]{13}$/, "A South African ID number has 13 digits").optional(),
  nsfasNumber: C.Text(20).optional(),
  dateOfBirth: C.DateOnly.optional(),
  sexAtBirth: C.SexAtBirth.optional(),
  heightCm: z.number().int().min(120).max(220).optional(),
  weightKg: z.number().int().min(30).max(300).optional(),
  smoker: z.boolean().optional(),
  takesBpMedication: z.boolean().optional(),
  diabetes: C.Diabetes.optional(),
  lowDataMode: z.boolean().optional(),
  emailVisitNotices: z.boolean().optional(),
});
export const MemberProfileDto = MemberProfileUpsertDto.extend({
  userId: C.Id, createdAt: C.Timestamp, updatedAt: C.Timestamp,
});

// ---- address ----
export const AddressCreateDto = z.object({
  kind: C.AddressKind.default("home"),
  formatted: C.Text(300).min(5),
  street: C.Text(200).optional(),
  unit: C.Text(100).optional(),
  suburb: C.Text(100).optional(),
  city: C.Text(100).optional(),
  province: C.Text(100).optional(),
  postalCode: C.Text(10).optional(),
  country: z.string().length(2).default("ZA"),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  placeId: C.Text(300).optional(),
  provider: C.MapProvider.default("manual"),
  directions: C.Text(500).optional(),
  isDefault: z.boolean().default(false),
});
export const AddressUpdateDto = AddressCreateDto.partial();
export const AddressDto = AddressCreateDto.extend({ ...C.Audit, userId: C.Id });

// ---- staff_member (nurses) ----
export const StaffCreateDto = z.object({
  userId: C.Id.optional(),
  staffCode: z.string().regex(/^PN-[A-Z0-9]{4}$/, "Nurse IDs look like PN-7K3Q"),
  fullName: C.Text(120).min(2),
  email: z.email(),
  title: C.Text(80).optional(),
  active: z.boolean().default(true),
  mayPrescribe: z.boolean().default(false),
});
export const StaffUpdateDto = StaffCreateDto.partial();
export const StaffDto = StaffCreateDto.extend({ ...C.Audit, lastSignInAt: C.Timestamp.nullable().optional() });

// ---- staff_shift ----
export const ShiftCreateDto = z.object({
  staffId: C.Id,
  startsAt: C.Timestamp,
  endsAt: C.Timestamp,
  note: C.Text(500).optional(),
}).refine((s) => new Date(s.endsAt) > new Date(s.startsAt), { message: "A shift must end after it starts", path: ["endsAt"] });
export const ShiftUpdateDto = z.object({
  startsAt: C.Timestamp.optional(), endsAt: C.Timestamp.optional(), note: C.Text(500).optional(),
});
export const ShiftDto = z.object({ ...C.Audit, staffId: C.Id, startsAt: C.Timestamp, endsAt: C.Timestamp, note: z.string().nullable().optional() });
