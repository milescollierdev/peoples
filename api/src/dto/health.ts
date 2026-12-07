// DTOs: face scan (VivaScore) and the Ayo symptom checker
import { z } from "zod";
import * as C from "./common.js";

// ---- face_scan (+ results, observations, indicators) ----
export const FaceScanResultDto = z.object({
  type: C.Text(80).min(1),          // e.g. Longevity_Score, BloodPressureRisk
  name: C.Text(120).min(1),
  value: z.union([z.string(), z.number()]).transform(String),
  status: C.Text(40).optional(),
  observedAt: C.Timestamp.optional(),
});
export const FaceScanObservationDto = z.object({
  area: C.Text(80).min(1), finding: C.Text(500).min(1), severity: C.FindingSeverity.default("none"),
});
export const FaceScanIndicatorDto = z.object({
  label: C.Text(80).min(1), score: z.number().optional(), note: C.Text(500).optional(),
});
export const FaceScanCreateDto = z.object({
  imageUri: C.Text(500).optional(),
  verificationStatus: C.VerificationStatus.optional(),
  identityConfidence: z.number().min(0).max(1).optional(),
  samePerson: z.boolean().optional(),
  photoQuality: C.Text(40).optional(),
  healthScore: z.number().min(0).max(1000).optional(),
  summary: C.Text(2000).optional(),
  bpSystolic: z.number().int().min(50).max(260).optional(),
  bpDiastolic: z.number().int().min(30).max(160).optional(),
  pulseRate: z.number().int().min(20).max(250).optional(),
  temperatureC: z.number().min(30).max(45).optional(),
  vitalsSource: C.VitalsSource.optional(),
  measuredAt: C.Timestamp.optional(),
  results: z.array(FaceScanResultDto).max(100).default([]),
  observations: z.array(FaceScanObservationDto).max(50).default([]),
  indicators: z.array(FaceScanIndicatorDto).max(50).default([]),
});
export const FaceScanUpdateDto = FaceScanCreateDto.partial();
export const FaceScanDto = FaceScanCreateDto.extend({ ...C.Audit, userId: C.Id });

// ---- vivascore_profile (server-managed link to the VivaScore profile) ----
export const VivaScoreProfileDto = z.object({
  ...C.Audit, userId: C.Id, environment: C.VivaScoreEnvironment, profileId: z.string(), obsGeneration: z.number().int(),
});

// ---- symptom_session (+ messages, possible conditions, red flags) ----
export const SymptomMessageDto = z.object({ role: C.ChatRole, content: C.Text(4000).min(1) });
export const PossibleConditionDto = z.object({ condition: C.Text(200).min(1), basis: C.Text(1000).optional() });
export const SymptomSessionCreateDto = z.object({
  primarySymptom: C.Text(300).min(2),
  faceScanId: C.Id.optional(),
  aiSummary: C.Text(4000).optional(),
  urgency: C.TriageUrgency.optional(),
  recommendedAction: C.Text(1000).optional(),
  readyForConsult: z.boolean().default(false),
  status: C.SessionStatus.default("active"),
  messages: z.array(SymptomMessageDto).max(200).default([]),
  possibleConditions: z.array(PossibleConditionDto).max(20).default([]),
  redFlags: z.array(C.Text(300).min(1)).max(20).default([]),
});
export const SymptomSessionUpdateDto = SymptomSessionCreateDto.partial();
export const SymptomSessionDto = SymptomSessionCreateDto.extend({ ...C.Audit, userId: C.Id });
