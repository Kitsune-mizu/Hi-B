import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  addressToStoredValue,
  formatAddress,
  getLegacyAddress,
  parseAddressEntry,
  type AddressRecord,
} from "../lib/account/address-utils";

const source = (relativePath: string) =>
  readFile(new URL(relativePath, import.meta.url), "utf8");

test("address entries round-trip as structured JSON without a schema change", () => {
  const address: AddressRecord = {
    id: "address-1",
    label: "Office",
    recipientName: "Hikaru Yamada",
    recipientPhone: "+628123456789",
    street: "Jl. Melati No. 10",
    subdistrict: "Menteng",
    district: "Menteng",
    city: "Jakarta Pusat",
    province: "DKI Jakarta",
    postalCode: "10310",
    country: "Indonesia",
    isDefault: true,
  };

  const restored = parseAddressEntry({
    id: address.id,
    entry_value: addressToStoredValue(address),
    label: address.label,
    is_primary: address.isDefault,
  });

  assert.equal(restored.id, address.id);
  assert.equal(restored.label, address.label);
  assert.equal(restored.recipientName, address.recipientName);
  assert.equal(restored.recipientPhone, address.recipientPhone);
  assert.equal(restored.city, address.city);
  assert.equal(restored.isDefault, true);
  assert.match(formatAddress(restored), /Jl\. Melati No\. 10/);
  assert.match(formatAddress(restored), /Indonesia/);
});

test("legacy users address is preserved as the first default address", () => {
  const legacy = getLegacyAddress({
    name: "Hikaru Yamada",
    phone: "+628123456789",
    address: "Old address line",
    street: "Jl. Lama No. 1",
    city: "Bandung",
    province: "Jawa Barat",
    postal_code: "40115",
    country: "Indonesia",
  });

  assert.ok(legacy);
  assert.equal(legacy.id, "legacy");
  assert.equal(legacy.isDefault, true);
  assert.equal(legacy.recipientName, "Hikaru Yamada");
  assert.equal(legacy.recipientPhone, "+628123456789");
});

test("legacy plain-text address entries remain readable", () => {
  const parsed = parseAddressEntry({
    id: "legacy-entry",
    entry_value: "Old address stored as text",
    label: "Home",
    is_primary: true,
  });

  assert.equal(parsed.street, "Old address stored as text");
  assert.equal(parsed.isDefault, true);
});

test("profile page uses separate full name, display name, email, and phone controls", async () => {
  const page = await source("../app/account/profile/page.tsx");
  const form = await source("../components/account/personal-name-form.tsx");
  const editor = await source("../components/account/sensitive-field-editor.tsx");

  assert.match(page, /PersonalNameForm/);
  assert.match(page, /field="email"/);
  assert.match(page, /field="phone"/);
  assert.match(form, /fullName/);
  assert.match(form, /displayName/);
  assert.match(form, /updateProfileNames/);
  assert.match(editor, /Confirm Password/);
  assert.match(editor, /updateSensitiveProfileField/);
});

test("sensitive profile edits require Auth confirmation and atomic shared lockout", async () => {
  const action = await source("../app/actions/profile-settings.ts");
  const editor = await source("../components/account/sensitive-field-editor.tsx");
  const callback = await source("../app/auth/callback/route.ts");
  const databaseTypes = await source("../lib/database-types.ts");

  assert.match(action, /signInWithPassword/);
  assert.match(action, /persistSession:\s*false/);
  assert.match(action, /MAX_PASSWORD_ATTEMPTS\s*=\s*3/);
  assert.match(action, /LOCKOUT_MINUTES\s*=\s*30/);
  assert.match(action, /hibi_profile_sensitive_gate/);
  assert.match(action, /auth\.supabase\.auth\.updateUser\(/);
  assert.match(action, /emailRedirectTo/);
  assert.match(action, /verifyOtp\(\{[\s\S]*?type:\s*"phone_change"/);
  assert.match(action, /record_auth_security_attempt/);
  assert.doesNotMatch(action, /email_confirm:\s*true/);
  assert.doesNotMatch(
    action,
    /admin\.auth\.admin\.updateUserById\(\s*auth\.user\.id,\s*\{\s*email:/,
  );
  assert.doesNotMatch(action, /recipientPhone:\s*normalizedPhone/);
  assert.match(editor, /verifySensitivePhoneChange/);
  assert.match(editor, /stage === "verify-phone"/);
  assert.match(callback, /type === "email_change"/);
  assert.match(callback, /type === "signup" \|\| type === "email"/);
  assert.match(databaseTypes, /record_auth_security_attempt/);
  assert.doesNotMatch(action, /console\.(?:log|error)\([^)]*password/i);
});

test("address actions scope reads and mutations to the authenticated owner", async () => {
  const action = await source("../app/actions/addresses.ts");

  assert.match(action, /\.eq\("user_id", userId\)/);
  assert.match(action, /getAddressRows\(supabase, user\.id\)/);
  assert.match(action, /entry_type", "address"/);
  assert.match(action, /setDefaultAddressAction/);
  assert.match(action, /deleteAddressAction/);
  assert.match(action, /rpc\("save_profile_address"/);
  assert.match(action, /rpc\("set_primary_profile_address"/);
  assert.match(action, /rpc\("delete_profile_address"/);
});

test("primary address synchronization keeps contact phone separate and checkout can select an address", async () => {
  const action = await source("../app/actions/addresses.ts");
  const checkout = await source("../components/checkout/checkout-form.tsx");

  assert.match(action, /\.from\("users"\)\s*\.update\(/);
  assert.match(action, /postal_code:\s*null/);
  assert.doesNotMatch(action, /recipientPhone\s*\?\s*\{\s*phone:/);
  assert.doesNotMatch(action, /syncPrimaryAddress/);
  assert.match(action, /rpc\(\s*"save_profile_address"/);
  assert.match(action, /rpc\("set_primary_profile_address"/);
  assert.match(action, /rpc\("delete_profile_address"/);
  assert.match(checkout, /selectedAddressId/);
  assert.match(checkout, /setSelectedAddressId/);
  assert.match(checkout, /selectedAddress\?\.recipientName/);
  assert.match(checkout, /selectedAddress\?\.recipientPhone/);
  assert.match(checkout, /flatAddressForDB/);
});


test("account navigation stays in the header and notification badges remain in both menus", async () => {
  const layout = await source("../app/account/layout.tsx");
  const header = await source("../components/layout/header.tsx");

  assert.doesNotMatch(layout, /AccountSidebar/);
  assert.match(header, /href="\/account\/notifications"/);
  assert.match(header, /NotificationCenter/);
  assert.ok(
    (header.match(/unreadNotificationsCount > 0/g) || []).length >= 2,
    "Notification unread-count badges must remain in the burger menu and account dropdown",
  );
  assert.match(header, /unreadNotificationsCount > 99 \? "99\+"/);
});

test("notification center reports its unread count to the header badges", async () => {
  const center = await source("../components/notifications/notification-center.tsx");

  assert.match(center, /onUnreadCountChange\?:\s*\(count: number\) => void/);
  assert.match(center, /onUnreadCountChange\?\.\(headerUnreadCount\)/);
  assert.match(center, /\[headerUnreadCount, onUnreadCountChange\]/);
});

test("password verification narrows nullable auth errors safely", async () => {
  const action = await source("../app/actions/profile-settings.ts");

  assert.match(
    action,
    /error !== null &&\s*\(error\.status === 400 \|\| error\.code === "invalid_credentials"\)/,
  );
});

test("sensitive editor uses mount-safe clock and asynchronous lockout loading", async () => {
  const editor = await source("../components/account/sensitive-field-editor.tsx");

  assert.match(editor, /useState\(0\)/);
  assert.doesNotMatch(editor, /useState\(Date\.now\(\)\)/);
  assert.doesNotMatch(editor, /setCurrentValue\(value\)/);
  assert.doesNotMatch(editor, /if \(lockedUntil && !isLocked\)\s*\{/);
  assert.match(editor, /setTimeout\(refreshLockout, 0\)/);
});


test("payment methods moved from settings to profile", async () => {
  const accountPage = await source("../app/account/page.tsx");
  const paymentPage = await source("../app/account/payment-methods/page.tsx");
  const settingsPage = await source("../app/account/settings/page.tsx");
  const settingsContent = await source("../components/account/settings-content.tsx");

  assert.match(accountPage, /href="\/account\/payment-methods"/);
  assert.match(paymentPage, /ProfilePaymentMethods/);
  assert.doesNotMatch(settingsPage, /saved_payment_methods/);
  assert.doesNotMatch(settingsContent, /PaymentMethodsList/);
});

test("masks email and phone numbers preserving start and end initials in previews and forms", async () => {
  const { maskEmail, maskPhone } = await import("../lib/account/mask-contact");

  assert.equal(maskEmail("priyafawaz@gmail.com"), "p********z@gmail.com");
  assert.equal(maskEmail("ab@example.com"), "a*@example.com");
  assert.equal(maskPhone("+6281234567890"), "+628*******890");
  assert.equal(maskPhone("0812-3456-7890"), "0812-****-*890");

  const identityHeader = await source("../components/account/profile-identity-header.tsx");
  const accountPage = await source("../app/account/page.tsx");
  const sensitiveEditor = await source("../components/account/sensitive-field-editor.tsx");
  const addressForm = await source("../components/account/address-form.tsx");

  assert.match(identityHeader, /maskEmail/);
  assert.match(accountPage, /maskPhone/);
  assert.match(sensitiveEditor, /maskEmail/);
  assert.match(sensitiveEditor, /maskPhone/);
  assert.match(addressForm, /maskPhone/);
});

test("buttons use rounded-full and high-contrast hover states with single Lenis CSS import", async () => {
  const buttonUi = await source("../components/ui/button.tsx");
  const globalsCss = await source("../app/globals.css");
  const rootProvider = await source("../components/providers/root-provider.tsx");

  assert.match(buttonUi, /rounded-full/);
  assert.doesNotMatch(buttonUi, /hover:text-accent-foreground/);
  assert.match(buttonUi, /hover:text-slate-950/);
  assert.equal((globalsCss.match(/lenis\/dist\/lenis\.css/g) || []).length, 1);
  assert.match(rootProvider, /SmoothScrollProvider/);
});

test("auth redirects preserve the protected URL and password recovery supports PKCE", async () => {
  const middleware = await source("../lib/supabase/middleware.ts");
  const callback = await source("../app/auth/callback/route.ts");
  const forgot = await source("../app/auth/forgot-password/page.tsx");
  const reset = await source("../app/auth/reset-password/page.tsx");
  const actions = await source("../app/actions/auth-actions.ts");
  const signup = await source("../app/auth/sign-up/page.tsx");
  const verify = await source("../app/auth/verify-email/page.tsx");

  assert.match(middleware, /request\.nextUrl\.pathname\}\$\{request\.nextUrl\.search\}/);
  assert.match(callback, /exchangeCodeForSession\(code\)/);
  assert.match(callback, /if \(next === "\/auth\/reset-password"\)[\s\S]*?recoveryRedirect/);
  assert.doesNotMatch(callback, /if \(next === "\/auth\/reset-password"\)[\s\S]*?signOut/);
  assert.match(callback, /RECOVERY_RETURN_TO_COOKIE/);
  assert.match(forgot, /callbackUrl\.searchParams\.set\("returnTo", returnTo\)/);
  assert.match(reset, /result\.returnTo/);
  assert.match(actions, /RECOVERY_RETURN_TO_COOKIE/);
  assert.match(actions, /requestedReturnTo\.startsWith\("\/auth\/"\)/);
  assert.match(actions, /safeReturnTo/);
  assert.match(signup, /signUpUser\(email, password, name, returnTo\)/);
  assert.match(signup, /getSafeRedirectPath/);
  assert.match(verify, /returnTo: requestedReturnTo/);
  assert.match(verify, /router\.push\(loginHref\)/);
});

test("address primary selection and security attempts are enforced transactionally in the database", async () => {
  const migration = await source("../supabase/migrations/20261205045300_atomic_profile_addresses.sql");
  const mirrorMigration = await source("../supabase/migrations/20261205050513_sync_legacy_address_atomically.sql");
  const mirrorCompatibilityMigration = await source("../supabase/migrations/20261205050604_normalize_legacy_address_mirror.sql");
  const securityMigration = await source("../supabase/migrations/20261205045304_atomic_security_attempts.sql");
  const baseline = await source("../script/database/hibi_database_baseline.sql");
  const functions = await source("../script/database/hibi_database_baseline.sql");

  assert.match(migration, /user_profile_entries_one_primary_address/);
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(mirrorMigration, /private\.sync_legacy_primary_address/);
  assert.match(mirrorMigration, /create or replace function private\.sync_legacy_primary_address/i);
  assert.match(mirrorCompatibilityMigration, /chr\(10\)/);
  assert.doesNotMatch(mirrorMigration, /users\.phone\s*=/i);
  assert.match(migration, /create or replace function public\.save_profile_address/i);
  assert.match(migration, /create or replace function public\.set_primary_profile_address/i);
  assert.match(migration, /create or replace function public\.delete_profile_address/i);
  assert.match(migration, /grant execute on function public\.save_profile_address[\s\S]*?to authenticated/i);
  assert.match(baseline, /user_profile_entries_one_primary_address/);
  assert.match(functions, /create or replace function private\.sync_legacy_primary_address/);
  assert.match(functions, /create or replace function public\.save_profile_address/i);
  assert.match(functions, /chr\(10\)/);
  assert.match(securityMigration, /create or replace function public\.record_auth_security_attempt/i);
  assert.match(securityMigration, /pg_advisory_xact_lock/);
  assert.match(securityMigration, /revoke all on function public\.record_auth_security_attempt[\s\S]*?from public, anon, authenticated/i);
  assert.match(securityMigration, /grant execute on function public\.record_auth_security_attempt[\s\S]*?to service_role/i);
});

test("phone-change reservations are private, unique, and service-role only", async () => {
  const migration = await source("../supabase/migrations/20261205051130_private_phone_change_reservations.sql");
  const schema = await source("../script/database/hibi_database_baseline.sql");
  const functions = await source("../script/database/hibi_database_baseline.sql");
  const types = await source("../lib/database-types.ts");

  assert.match(migration, /phone_number text not null unique/i);
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(migration, /expires_at <= now\(\)/);
  assert.match(migration, /revoke all on function public\.reserve_auth_phone_change[\s\S]*?from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.reserve_auth_phone_change[\s\S]*?to service_role/i);
  assert.match(schema, /create table if not exists private\.phone_change_reservations/i);
  assert.match(functions, /create or replace function public\.reserve_auth_phone_change/i);
  assert.match(types, /reserve_auth_phone_change:/);
  assert.match(types, /release_auth_phone_change:/);
});

test("notification preferences use one upsert and account deletion lockout fails closed", async () => {
  const action = await source("../app/actions/account-settings.ts");

  assert.match(action, /\.upsert\([\s\S]*?onConflict:\s*"user_id"/);
  assert.match(action, /record_auth_security_attempt/);
  assert.match(action, /if \(!admin\) \{[\s\S]*?Account security service is temporarily unavailable/);
  const lockCheckStart = action.indexOf("async function checkDeleteRateLock(");
  const lockCheckEnd = action.indexOf(
    "async function findAccountDeletionBlockers(",
    lockCheckStart,
  );
  assert.ok(lockCheckStart >= 0 && lockCheckEnd > lockCheckStart);
  const lockCheck = action.slice(lockCheckStart, lockCheckEnd);
  assert.match(lockCheck, /recordDeleteVerificationAttempt/);
  assert.doesNotMatch(lockCheck, /from\("auth_logs"\)|\.insert\(/);
});

test("checkout cancel and email-change UI avoid browser-history assumptions and require confirmation", async () => {
  const productEditor = await source("../components/admin/product-edit-form.tsx");
  const profileAction = await source("../app/actions/profile-settings.ts");
  const profileEditor = await source("../components/account/sensitive-field-editor.tsx");

  assert.doesNotMatch(productEditor, /router\.back\(\)/);
  assert.match(productEditor, /router\.push\("\/admin\/products"\)/);
  assert.doesNotMatch(profileAction, /email_confirm:\s*true/);
  assert.match(profileEditor, /confirmation link was sent/i);
});


test("phone changes remain disabled unless SMS confirmation is explicitly enabled", async () => {
  const action = await source("../app/actions/profile-settings.ts");
  const editor = await source("../components/account/sensitive-field-editor.tsx");

  assert.match(action, /HIBI_PHONE_CHANGE_ENABLED !== "true"/);
  assert.match(action, /pendingPhone === normalizedPhone/);
  assert.match(action, /reserve_auth_phone_change/);
  assert.match(action, /release_auth_phone_change/);
  assert.match(action, /type: "phone_change"/);
  assert.match(editor, /SMS Verification Code/);
  assert.match(editor, /verifySensitivePhoneChange/);
});
