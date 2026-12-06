import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const source = (relativePath: string) =>
  readFile(new URL(relativePath, import.meta.url), "utf8");

test("global providers do not mount duplicate cart and notification stores", async () => {
  const rootProvider = await source("../components/providers/root-provider.tsx");
  assert.doesNotMatch(rootProvider, /CartProvider|NotificationProvider/);
  await assert.rejects(access(new URL("../contexts/cart-context.tsx", import.meta.url)));
  await assert.rejects(access(new URL("../contexts/notification-context.tsx", import.meta.url)));
});

test("public product API is read-only and legacy admin product route is removed", async () => {
  const publicProducts = await source("../app/api/products/route.ts");
  assert.match(publicProducts, /export async function GET/);
  assert.doesNotMatch(publicProducts, /export async function (POST|PATCH|DELETE)/);
  assert.doesNotMatch(publicProducts, /requireAdminApiSession|buildProductInsertPayload/);
  await assert.rejects(access(new URL("../app/api/products/[id]/route.ts", import.meta.url)));
  const adminForm = await source("../components/admin/product-edit-form.tsx");
  assert.match(adminForm, /\/api\/admin\/products/);
});

test("service-role Supabase client is guarded as server-only", async () => {
  const serverClient = await source("../lib/supabase/server.ts");
  assert.match(serverClient, /^import ["']server-only["'];/);
});

test("product quick actions remain accessible without hover on touch devices", async () => {
  const productCard = await source("../components/products/product-card.tsx");
  assert.match(productCard, /opacity-100 translate-y-0 group-focus-within:opacity-100/);
  assert.match(productCard, /\[@media\(hover:hover\)\]:opacity-0/);
});

test("admin order status route validates status and cancellation restoration", async () => {
  const route = await source("../app/api/admin/orders/[id]/status/route.ts");
  assert.match(route, /isAdminAssignableOrderStatus\(status\)/);
  assert.match(route, /isCancellationRestoreStatus\(restore_status\)/);
  assert.match(route, /existingOrder\.status !== "canceled_request"/);
});

test("Stripe webhook signatures reject stale timestamps", async () => {
  const webhook = await source("../app/api/webhooks/stripe/route.ts");
  assert.match(webhook, /signatureToleranceSeconds = 300/);
  assert.match(webhook, /Math\.abs\(currentTimestampSeconds - timestampSeconds\)/);
  assert.match(webhook, /timingSafeEqual/);
});

test("customer and admin authorization decisions do not read user-editable roles", async () => {
  const paths = [
    "../app/page.tsx",
    "../app/products/page.tsx",
    "../app/auth/logout/route.ts",
    "../components/notifications/notification-center.tsx",
  ];
  for (const path of paths) {
    const content = await source(path);
    assert.equal(content.includes("user_metadata?.role"), false);
  }
});

test("cart increment is not automatically retried after an ambiguous network result", async () => {
  const hook = await source("../hooks/use-cart-actions.ts");
  const start = hook.indexOf("const addToCart = useCallback(");
  const end = hook.indexOf("const updateQuantity = useCallback(", start);
  assert.ok(start >= 0 && end > start);
  const addBlock = hook.slice(start, end);
  assert.match(addBlock, /inFlightAddIdsRef/);
  assert.doesNotMatch(addBlock, /retryAction/);
});

test("remote product image hosts are allowlisted and optimized", async () => {
  const nextConfig = await source("../next.config.mjs");
  const productCard = await source("../components/products/product-card.tsx");
  assert.equal(nextConfig.includes('hostname: "**"'), false);
  assert.ok(nextConfig.includes("dxuwadqgnajqddmwmoaz.supabase.co"));
  assert.ok(nextConfig.includes("image.made-in-china.com"));
  assert.ok(nextConfig.includes("encrypted-tbn0.gstatic.com"));
  assert.equal(productCard.includes("unoptimized"), false);
});

test("trusted profile role helper is the single shared database lookup", async () => {
  const helper = await source("../lib/supabase/user-role.ts");
  assert.match(helper, /\.from\("users"\)[\s\S]*?\.select\("role"\)/);
  assert.match(helper, /\.maybeSingle\(\)/);
  assert.doesNotMatch(helper, /service_role|user_metadata/);

  const consumers = [
    "../app/page.tsx",
    "../app/products/page.tsx",
    "../app/account/layout.tsx",
    "../app/admin/layout.tsx",
    "../app/auth/logout/route.ts",
    "../lib/supabase/admin-auth.ts",
    "../lib/supabase/middleware.ts",
    "../components/notifications/notification-center.tsx",
  ];
  for (const path of consumers) {
    assert.match(await source(path), /getTrustedUserRole/);
  }
});

test("order statuses have one canonical definition", async () => {
  const constants = await source("../lib/constants.ts");
  const statusRules = await source("../lib/constants/order-status.ts");
  assert.match(constants, /export const ORDER_STATUSES =/);
  assert.match(constants, /CANCELED_REQUEST:\s*"canceled_request"/);
  assert.match(statusRules, /import\s*\{[\s\S]*ORDER_STATUSES[\s\S]*from\s*["']@\/lib\/constants["']/);
  assert.doesNotMatch(statusRules, /"pending"|"processing"|"confirmed"|"preparing"|"shipped"|"delivered"|"cancelled"|"canceled_request"/);
});

test("CSP image sources are restricted to verified assets", async () => {
  const csp = await source("../lib/security/csp.ts");
  assert.equal(csp.includes('"https:"'), false);
  assert.equal(csp.includes('hostname: "**"'), false);
  assert.ok(csp.includes("https://dxuwadqgnajqddmwmoaz.supabase.co"));
  assert.ok(csp.includes("https://image.made-in-china.com"));
  assert.ok(csp.includes("https://encrypted-tbn0.gstatic.com"));
});

test("admin order status presentation covers every canonical status", async () => {
  const constants = await source("../lib/constants.ts");
  const adminTable = await source("../components/admin/realtime-orders-table.tsx");
  const statusBlock = constants.match(
    /export const ORDER_STATUSES = \{([\s\S]*?)\} as const;/,
  )?.[1];
  assert.ok(statusBlock, "Canonical ORDER_STATUSES block must exist");
  const statuses = [...statusBlock.matchAll(/^\s+[A-Z_]+:\s*"([^"]+)"/gm)]
    .map((match) => match[1]);
  assert.equal(statuses.length, 8);

  for (const status of statuses) {
    assert.match(adminTable, new RegExp(`^\\s+${status}:`, "m"));
  }
});
