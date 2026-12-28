import type { PastelColorKey } from "@/config/theme";
import type { ProfileId } from "@/lib/database/schema";

export type PartnerRole = ProfileId;

export interface PlannerModuleDefinition {
  key: string;
  title: string;
  description: string;
  accent: PastelColorKey;
}
