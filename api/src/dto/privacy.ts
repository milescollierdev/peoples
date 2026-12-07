// DTOs: POPIA consent, data requests, the staff access log and app switches
import { z } from "zod";
import * as C from "./common.js";

// ---- consent_record (append-only: a new record per decision, never edited) ----
export const ConsentCreateDto = z.object({
  consentType: C.ConsentType,
  version: C.Text(40).min(1),         // version of the wording that was shown
  accepted: z.boolean(),
  language: C.AppLanguage.optional(), // language the member read it in
});
export const ConsentDto = ConsentCreateDto.extend({ ...C.Audit, userId: C.Id, acceptedAt: C.Timestamp });

// ---- data_request (export my data / delete my data) ----
export const DataRequestCreateDto = z.object({
  type: C.DataRequestType,
  note: C.Text(1000).optional(),
});
export const DataRequestUpdateDto = z.object({ // admin only
  status: C.DataRequestStatus.optional(),
  note: C.Text(1000).optional(),
});
export const DataRequestDto = DataRequestCreateDto.extend({
  ...C.Audit, userId: C.Id.nullable(), userEmail: z.string(), status: C.DataRequestStatus,
  handledById: C.Id.nullable(), handledAt: C.Timestamp.nullable(),
});

// ---- staff_access_log (written by the server; admins can read it) ----
export const StaffAccessLogDto = z.object({
  ...C.Audit, staffId: C.Id.nullable(), staffEmail: z.string().nullable(), action: z.string(),
  consultationId: C.Id.nullable(), at: C.Timestamp,
});

// ---- app_switch (feature switches, keyed by name) ----
export const AppSwitchUpdateDto = z.object({
  isOn: z.boolean(),
  label: C.Text(120).optional(),
  description: C.Text(500).optional(),
});
export const AppSwitchCreateDto = AppSwitchUpdateDto.extend({
  key: z.string().regex(/^[a-z0-9_]{1,64}$/, "Use lowercase letters, numbers or underscores"),
});
export const AppSwitchDto = z.object({
  key: z.string(), isOn: z.boolean(), label: z.string().nullable(), description: z.string().nullable(),
  updatedById: C.Id.nullable(), createdAt: C.Timestamp, updatedAt: C.Timestamp,
});
