import { z } from "zod";
import { DRIVING_LICENCES, MAX_WORK_AREAS, WORK_ABOUT_MAX } from "@easyhouse/shared";

// Forma dos dados do CV (web e app). As regras de negócio vivem na BD (work_save_profile).
export const profileSchema = z.object({
  display_name: z.string().trim().min(1).max(80),
  available_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  languages: z.array(z.string().max(10)).max(12),
  driving_licence: z.enum(DRIVING_LICENCES),
  safety_training: z.boolean(),
  about: z.string().max(WORK_ABOUT_MAX).nullable(),
  visible: z.boolean(),
  whole_district_id: z.string().regex(/^\d{2}$/).nullable(),
  areas: z.array(z.string().regex(/^\d{4}$/)).max(MAX_WORK_AREAS),
  trades: z.array(z.object({ key: z.string().min(1).max(80), years: z.number().int().min(0).max(60) })).min(1).max(20),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const onboardingSchema = profileSchema.extend({
  consent: z.literal(true),
  suggestion: z.string().trim().max(80).optional(),
  account: z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email(),
    password: z.string().min(8).max(72),
  }).optional(),
});

export function workErrKey(e: { message?: string; code?: string } | null): string {
  const m = e?.message ?? "";
  const hit = m.match(/(work|catalog|auth|plan)\.err\.[A-Za-z]+/);
  if (hit) return hit[0];
  if (e?.code === "42501") return "work.err.forbidden";
  return "work.err.generic";
}
