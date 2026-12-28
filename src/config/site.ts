export const siteConfig = {
  name: "Together Stronger",
  tagline: "A shared habit tracker, faith journal, and life planner for two.",
  description:
    "Together Stronger is a calm, shared digital planner and wellness workspace built for two partners to grow in habits, faith, studies, health, finances, and memories.",
  workspaceCapacity: 2,
} as const;

export type SiteConfig = typeof siteConfig;
