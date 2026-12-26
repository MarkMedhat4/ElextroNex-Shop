/** Admin roles and what each one may do. Enforced on the server in every page, action and route. */
export const ROLES = ["owner", "manager", "staff"] as const;
export type Role = (typeof ROLES)[number];

export const CAPABILITIES = {
  orders: ["owner", "manager", "staff"],
  requests: ["owner", "manager", "staff"],
  payments: ["owner", "manager"],
  quotations: ["owner", "manager"],
  catalog: ["owner", "manager"],
  inventory: ["owner", "manager"],
  coupons: ["owner", "manager"],
  customers: ["owner", "manager"],
  analytics: ["owner", "manager"],
  settings: ["owner"],
  admins: ["owner"],
  audit: ["owner"],
} as const satisfies Record<string, readonly Role[]>;
export type Capability = keyof typeof CAPABILITIES;

export const can = (role: Role, cap: Capability) => (CAPABILITIES[cap] as readonly Role[]).includes(role);
/** A database without migration 0006 has no role column: every existing admin is the owner. */
export const toRole = (value: unknown): Role => (value === undefined || value === null ? "owner" : ROLES.includes(value as Role) ? (value as Role) : "staff");
