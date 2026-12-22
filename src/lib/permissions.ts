import type { Role } from "@prisma/client";

export type Permission =
  | "users.manage"
  | "registry.manage"
  | "positions.manage"
  | "events.manage"
  | "announcements.manage"
  | "documents.manage"
  | "campaigns.manage"
  | "donations.view"
  | "finance.manage"
  | "elections.manage"
  | "feedback.review"
  | "feedback.confidential"
  | "analytics.view"
  | "audit.view"
  | "societies.manage"
  | "societies.approve"
  | "lostfound.manage"
  | "welfare.manage"
  | "welfare.confidential"
  | "academic.manage"
  | "academic.review"
  | "academic.respond"
  | "academic.assign"
  | "academic.analytics"
  | "hostel.view"
  | "hostel.manage"
  | "hostel.register"
  | "hostel.inspect"
  | "hostel.review"
  | "hostel.publish"
  | "hostel.survey.analytics"
  | "hostel.recommend"
  | "hostel.suspend";

const ALL: Permission[] = [
  "users.manage", "registry.manage", "positions.manage", "events.manage", "announcements.manage",
  "documents.manage", "campaigns.manage", "donations.view", "finance.manage", "elections.manage",
  "feedback.review", "feedback.confidential", "analytics.view", "audit.view",
  "societies.manage", "societies.approve", "lostfound.manage", "welfare.manage", "welfare.confidential",
  "academic.manage", "academic.review", "academic.respond", "academic.assign", "academic.analytics",
  "hostel.view", "hostel.manage", "hostel.register", "hostel.inspect", "hostel.review",
  "hostel.publish", "hostel.survey.analytics", "hostel.recommend", "hostel.suspend",
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  STUDENT: [],
  CONTENT_EDITOR: ["announcements.manage", "documents.manage", "positions.manage", "analytics.view", "societies.manage", "lostfound.manage"],
  EVENTS_OFFICER: ["events.manage", "announcements.manage", "analytics.view"],
  TREASURER: ["campaigns.manage", "donations.view", "finance.manage", "documents.manage", "analytics.view"],
  ELECTORAL_COMMISSIONER: ["elections.manage", "registry.manage", "documents.manage", "analytics.view"],
  WELFARE_OFFICER: ["feedback.review", "feedback.confidential", "analytics.view", "lostfound.manage", "welfare.manage", "welfare.confidential"],
  ACADEMIC_AFFAIRS_DIRECTOR: ["academic.manage", "academic.review", "academic.respond", "academic.assign", "academic.analytics"],
  ACADEMIC_AFFAIRS_OFFICER: ["academic.review", "academic.respond"],
  SUPER_ADMIN: ALL,
};

export function can(role: Role, perm: Permission, grants: string[] = []) {
  return ROLE_PERMISSIONS[role].includes(perm) || grants.includes(perm);
}

export const isStaff = (role: Role) => role !== "STUDENT";

export const ROLE_LABELS: Record<Role, string> = {
  STUDENT: "Student",
  CONTENT_EDITOR: "Content Editor",
  EVENTS_OFFICER: "Events Officer",
  TREASURER: "Treasurer / Finance",
  ELECTORAL_COMMISSIONER: "Electoral Commissioner",
  WELFARE_OFFICER: "Welfare Officer",
  ACADEMIC_AFFAIRS_DIRECTOR: "Academic Affairs Director",
  ACADEMIC_AFFAIRS_OFFICER: "Academic Affairs Officer",
  SUPER_ADMIN: "Super Administrator",
};
