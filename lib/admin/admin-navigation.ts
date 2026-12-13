export type AdminNavIconKey =
  | "dashboard"
  | "products"
  | "orders"
  | "customers"
  | "notifications"
  | "analytics"
  | "monitoring"
  | "settings";

export interface AdminNavDefinition {
  href: string;
  label: string;
  jp: string;
  iconKey: AdminNavIconKey;
  hudPrefix: string;
  stampPrefix: string;
  linkedOnly?: boolean;
}

export interface ResolvedAdminNavItem extends AdminNavDefinition {
  code: string;
}

export interface ResolvedAdminSectorMeta {
  sectorNumber: string;
  hudCode: string;
  stampSubLabel: string;
}

/**
 * Daftar menu admin terpusat tanpa nomor manual.
 * Urutan nomor ("01", "02", dst.) otomatis dihitung berdasarkan menu yang aktif
 * untuk masing-masing mode (non-linked maupun linked admin).
 */
export const ADMIN_NAV_ITEMS: readonly AdminNavDefinition[] = [
  {
    href: "/admin/dashboard",
    label: "Dashboard",
    jp: "\u7ba1\u7406\u753b\u9762",
    iconKey: "dashboard",
    hudPrefix: "CMD",
    stampPrefix: "SYS",
  },
  {
    href: "/admin/products",
    label: "Products",
    jp: "\u88fd\u54c1",
    iconKey: "products",
    hudPrefix: "CAT",
    stampPrefix: "CAT",
  },
  {
    href: "/admin/orders",
    label: "Orders",
    jp: "\u6ce8\u6587",
    iconKey: "orders",
    hudPrefix: "DSP",
    stampPrefix: "ORD",
  },
  {
    href: "/admin/customers",
    label: "Customers",
    jp: "\u9867\u5ba2",
    iconKey: "customers",
    hudPrefix: "USR",
    stampPrefix: "USR",
    linkedOnly: true,
  },
  {
    href: "/admin/notifications",
    label: "Notifications",
    jp: "\u901a\u77e5",
    iconKey: "notifications",
    hudPrefix: "ALR",
    stampPrefix: "ALR",
  },
  {
    href: "/admin/analytics",
    label: "Analytics",
    jp: "\u5206\u6790",
    iconKey: "analytics",
    hudPrefix: "MET",
    stampPrefix: "MET",
    linkedOnly: true,
  },
  {
    href: "/admin/monitoring",
    label: "Monitoring",
    jp: "\u76e3\u8996",
    iconKey: "monitoring",
    hudPrefix: "MON",
    stampPrefix: "MON",
    linkedOnly: true,
  },
  {
    href: "/admin/settings",
    label: "Settings",
    jp: "\u8a2d\u5b9a",
    iconKey: "settings",
    hudPrefix: "SYS",
    stampPrefix: "SYS",
  },
];

export function formatSectorCode(index: number): string {
  return String(index + 1).padStart(2, "0");
}

export function getAdminNavItems(deviceLinkRequired: boolean): ResolvedAdminNavItem[] {
  const visible = deviceLinkRequired
    ? ADMIN_NAV_ITEMS
    : ADMIN_NAV_ITEMS.filter((item) => !item.linkedOnly);

  return visible.map((item, index) => ({
    ...item,
    code: formatSectorCode(index),
  }));
}

export function resolveAdminSectorForPath(
  pathname: string,
  deviceLinkRequired: boolean,
): ResolvedAdminSectorMeta | null {
  const items = getAdminNavItems(deviceLinkRequired);
  const matched = items.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );

  if (!matched) return null;

  return {
    sectorNumber: matched.code,
    hudCode: `${matched.hudPrefix} // SECTOR.${matched.code}`,
    stampSubLabel: `${matched.stampPrefix}.${matched.code}`,
  };
}