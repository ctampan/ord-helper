import type { Unit } from "./combination";

export const COMMUNITY_ROLES = ["story", "burgess"] as const;
export type CommunityRoleId = typeof COMMUNITY_ROLES[number];
export interface CommunityRole {
  role: CommunityRoleId;
  condition?: string;
}
export const STORY_BADGES_KEY = "ord_show_story_badges";
export const BURGESS_BADGES_KEY = "ord_show_burgess_badges";
export const COMMUNITY_ROLE_FILTERS = [
  { id: "community-story", label: "Story", group: "Roles" },
  { id: "community-burgess", label: "Burgess", group: "Roles" },
] as const;
export type CommunityRoleFilterId = typeof COMMUNITY_ROLE_FILTERS[number]["id"];

export function isCommunityRole(value: unknown): value is CommunityRole {
  if (!value || typeof value !== "object") return false;
  const entry = value as CommunityRole;
  return COMMUNITY_ROLES.includes(entry.role) &&
    (entry.condition === undefined || (typeof entry.condition === "string" && !!entry.condition.trim()));
}

export function hasCommunityRole(unit: Unit, role: CommunityRoleId): boolean {
  return unit.communityRoles?.some((entry) => entry.role === role) ?? false;
}

export function communityRoleConditions(unit: Unit, role: CommunityRoleId): string[] {
  const entries = unit.communityRoles?.filter((entry) => entry.role === role) || [];
  return [...new Set(entries.flatMap((entry) => entry.condition?.split(/;\s*/) || [])
    .filter((condition) => !/^requirement unspecified$/i.test(condition) && !/^Reference setup: 4-point trait enhancement$/i.test(condition))
    .map((condition) => condition.replace(/^Reference form:/, "Form:")))];
}

export function communityRoleDescription(unit: Unit, role: CommunityRoleId): string {
  const label = role === "story" ? "Story" : "Burgess";
  const conditions = communityRoleConditions(unit, role);
  return `${label}${conditions.length ? ` — ${conditions.join("; ")}` : ""}`;
}
