export const itemCategories = [
  "Electronics",
  "Keys & access",
  "Bags",
  "Apparel",
  "IDs & cards",
  "Eyewear",
  "Bottles & drinkware",
  "Books & notes",
  "Other",
] as const;

export const proofTypes = [
  "Serial number or engraving",
  "Receipt or order number",
  "Photo description",
  "Contents only the owner would know",
  "Campus ID number",
] as const;

export const sensitiveCategories = [
  "IDs & cards",
  "Keys & access",
  "Electronics",
] as const;

export const supportedLocales = ["en", "hi", "te"] as const;

export const deskNav = [
  {
    href: "/dashboard",
    label: "Dashboard",
    description: "Totals, smart search, map, and shift log",
  },
  {
    href: "/report/lost",
    label: "Report lost",
    description: "File a missing item",
  },
  {
    href: "/report/found",
    label: "Report found",
    description: "Log property turned in",
  },
  {
    href: "/matches",
    label: "AI matches",
    description: "Explainable & visual comparisons",
  },
  {
    href: "/verify",
    label: "Ownership",
    description: "Check a claim before release",
  },
  {
    href: "/recovery",
    label: "Recovery",
    description: "QR handoff & timeline",
  },
  {
    href: "/admin",
    label: "Admin",
    description: "Command centre & analytics",
  },
] as const;

export type DeskHref = (typeof deskNav)[number]["href"];
