// Builds the OpenAPI 3.1 document (the API's machine-readable contract) straight from the
// DTOs and resource list, so the documentation can never drift from the code.
import { z } from "zod";
import type { Resource } from "./crud.js";
import { resources } from "./resources.js";
import { ErrorDto } from "./dto/common.js";
import * as Care from "./dto/care.js";
import * as People from "./dto/people.js";
import * as Pharmacy from "./dto/pharmacy.js";
import { MeDto, MeUpdateDto } from "./workflows.js";

type Json = Record<string, unknown>;
const schema = (s: z.ZodType, io: "input" | "output" = "output"): Json => {
  const { $schema, ...rest } = z.toJSONSchema(s, { io, unrepresentable: "any" }) as Json;
  return rest;
};
// Named schemas live once under components.schemas and are referenced everywhere else.
const components: Record<string, Json> = {};
const names = new Map<z.ZodType, string>();
const named = (name: string, s: z.ZodType, io: "input" | "output" = "output") => {
  names.set(s, name);
  components[name] ??= schema(s, io);
  return s;
};
const json = (s: z.ZodType, io: "input" | "output" = "output") => {
  const name = names.get(s);
  return { content: { "application/json": { schema: name ? { $ref: `#/components/schemas/${name}` } : schema(s, io) } } };
};
const pascal = (s: string) => s.replace(/(^|[\s-])(\w)/g, (_, __, c: string) => c.toUpperCase()).replace(/\s/g, "");
named("Error", ErrorDto);
const errors = {
  400: { description: "Invalid input", ...json(ErrorDto) },
  401: { description: "Not signed in", ...json(ErrorDto) },
  403: { description: "Not allowed", ...json(ErrorDto) },
  404: { description: "Not found", ...json(ErrorDto) },
  409: { description: "Conflicts with an existing record", ...json(ErrorDto) },
  422: { description: "Breaks a business or database rule", ...json(ErrorDto) },
};
const who = (r: Resource, a: keyof Resource["access"]) => `Who: ${(r.access[a] ?? []).join(", ")}.`;
const secured = (r: Resource, a: keyof Resource["access"]) => (r.access[a]?.includes("public") ? [] : [{ bearer: [] }]);

export function buildOpenApi(): Json {
  const paths: Record<string, Json> = {};
  const add = (path: string, method: string, op: Json) => { (paths[path] ??= {})[method] = op; };

  for (const r of resources) {
    const n = pascal(r.name);
    named(n, r.readDto);
    components[`${n}Page`] = {
      type: "object", required: ["data", "total", "limit", "offset"],
      properties: {
        data: { type: "array", items: { $ref: `#/components/schemas/${n}` } },
        total: { type: "integer" }, limit: { type: "integer" }, offset: { type: "integer" },
      },
    };
    if (r.createDto) named(`${n}Create`, r.createDto, "input");
    if (r.updateDto) named(`${n}Update`, r.updateDto, "input");
  }
  for (const r of resources) {
    const base = `/api/v1/${r.path}`;
    const item = `${base}/{id}`;
    const idParam = { name: "id", in: "path", required: true, schema: r.idSchema ? schema(r.idSchema) : { type: "string", format: "uuid" } };
    if (r.access.list) add(base, "get", {
      tags: [r.tag], summary: `List ${r.name.toLowerCase()} records`, description: `${r.description} ${who(r, "list")}`,
      security: secured(r, "list"),
      parameters: [
        { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 200, default: 50 } },
        { name: "offset", in: "query", schema: { type: "integer", minimum: 0, default: 0 } },
        ...(r.filters ?? []).map((f) => ({ name: f, in: "query", schema: { type: "string" }, description: `Only rows where ${f} equals this` })),
      ],
      responses: { 200: { description: "A page of records", content: { "application/json": { schema: { $ref: `#/components/schemas/${pascal(r.name)}Page` } } } }, 401: errors[401], 403: errors[403] },
    });
    if (r.access.read) add(item, "get", {
      tags: [r.tag], summary: `Get one ${r.name.toLowerCase()}`, description: who(r, "read"), security: secured(r, "read"),
      parameters: [idParam], responses: { 200: { description: "The record", ...json(r.readDto) }, 401: errors[401], 404: errors[404] },
    });
    if (r.access.create && r.createDto) add(base, "post", {
      tags: [r.tag], summary: `Create a ${r.name.toLowerCase()}`, description: who(r, "create"), security: secured(r, "create"),
      requestBody: { required: true, ...json(r.createDto, "input") },
      responses: { 201: { description: "Created", ...json(r.readDto) }, 400: errors[400], 401: errors[401], 403: errors[403], 409: errors[409], 422: errors[422] },
    });
    if (r.access.update && r.updateDto) add(item, "patch", {
      tags: [r.tag], summary: `Update a ${r.name.toLowerCase()}`,
      description: `${who(r, "update")}${r.memberFields ? ` Members may change only: ${r.memberFields.join(", ")}.` : ""}`,
      security: secured(r, "update"), parameters: [idParam], requestBody: { required: true, ...json(r.updateDto, "input") },
      responses: { 200: { description: "Updated", ...json(r.readDto) }, 400: errors[400], 403: errors[403], 404: errors[404], 422: errors[422] },
    });
    if (r.access.delete) add(item, "delete", {
      tags: [r.tag], summary: `Delete a ${r.name.toLowerCase()}`, description: who(r, "delete"), security: secured(r, "delete"),
      parameters: [idParam], responses: { 204: { description: "Deleted" }, 403: errors[403], 404: errors[404] },
    });
  }

  const auth = [{ bearer: [] }];
  const idParam = [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }];
  add("/api/v1/me", "get", { tags: ["Me"], summary: "My account, profile, addresses and active plan", security: auth,
    responses: { 200: { description: "Me", ...json(MeDto) }, 401: errors[401] } });
  add("/api/v1/me", "patch", { tags: ["Me"], summary: "Change my name or app language", security: auth,
    requestBody: { required: true, ...json(MeUpdateDto, "input") }, responses: { 200: { description: "Updated", ...json(People.UserDto) }, 400: errors[400] } });
  add("/api/v1/me/profile", "get", { tags: ["Me"], summary: "My health profile", security: auth,
    responses: { 200: { description: "Profile", ...json(People.MemberProfileDto) }, 404: errors[404] } });
  add("/api/v1/me/profile", "put", { tags: ["Me"], summary: "Save my health profile (created on first save)", security: auth,
    requestBody: { required: true, ...json(People.MemberProfileUpsertDto, "input") },
    responses: { 200: { description: "Saved", ...json(People.MemberProfileDto) }, 400: errors[400], 409: errors[409] } });
  add("/api/v1/consultations/{id}/messages", "get", { tags: ["Consultations and care"], summary: "Chat messages in a visit",
    description: "Who: the visit's member, nurses, admins.", security: auth, parameters: idParam,
    responses: { 200: { description: "Messages, oldest first", ...json(z.object({ data: z.array(Care.ConsultMessageDto) })) }, 404: errors[404] } });
  add("/api/v1/consultations/{id}/messages", "post", { tags: ["Consultations and care"], summary: "Send a chat message in a visit",
    description: "Who: the visit's member, nurses. The sender's role and name are set by the server.", security: auth, parameters: idParam,
    requestBody: { required: true, ...json(Care.ConsultMessageCreateDto, "input") },
    responses: { 201: { description: "Sent", ...json(Care.ConsultMessageDto) }, 404: errors[404], 422: errors[422] } });
  add("/api/v1/consultations/{id}/finalize", "post", { tags: ["Consultations and care"], summary: "Finish a visit",
    description: "Who: nurses. In one transaction: saves the summary and notes, marks the visit completed, and optionally issues a prescription (nurses allowed to prescribe only), a sick note and a referral. Logged in staff_access_log.",
    security: auth, parameters: idParam, requestBody: { required: true, ...json(Care.FinalizeConsultationDto, "input") },
    responses: { 200: { description: "Finished", ...json(Care.FinalizeResultDto) }, 403: errors[403], 404: errors[404], 409: errors[409], 422: errors[422] } });
  add("/api/v1/medicine-orders/{id}/events", "post", { tags: ["Pharmacy and medicines"], summary: "Add a tracking update to an order",
    description: "Who: nurses, admins.", security: auth, parameters: idParam, requestBody: { required: true, ...json(Pharmacy.OrderEventDto, "input") },
    responses: { 201: { description: "Added", ...json(Pharmacy.OrderEventDto) }, 404: errors[404] } });
  add("/api/v1/sick-notes/verify/{code}", "get", { tags: ["Consultations and care"], summary: "Check a sick note is genuine",
    description: "Public, for employers. Returns the dates and issuing nurse only, never the member's name or health details. Limited to 20 checks a minute.",
    security: [], parameters: [{ name: "code", in: "path", required: true, schema: { type: "string" } }],
    responses: { 200: { description: "Result", ...json(Care.SickNoteVerificationDto) }, 429: { description: "Too many checks", ...json(ErrorDto) } } });
  add("/health", "get", { tags: ["System"], summary: "Is the API and database up?", security: [], responses: { 200: { description: "OK" } } });

  return {
    openapi: "3.1.0",
    info: {
      title: "Peoples API", version: "0.1.0",
      description: "REST API for Peoples, a South African telehealth app: face scan, symptom checker, nurse video visits, prescriptions and medicine delivery. Every field is camelCase here and snake_case in PostgreSQL.",
    },
    servers: [{ url: "http://localhost:3000" }],
    components: { schemas: components, securitySchemes: { bearer: { type: "http", scheme: "bearer", bearerFormat: "JWT" } } },
    tags: [...new Set([...resources.map((r) => r.tag), "Me", "System"])].map((name) => ({ name })),
    paths,
  };
}
