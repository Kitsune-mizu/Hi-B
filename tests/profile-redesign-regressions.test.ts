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

test("sensitive profile edits use password-only confirmation and persistent shared lockout", async () => {
  const action = await source("../app/actions/profile-settings.ts");

  assert.match(action, /signInWithPassword/);
  assert.match(action, /persistSession:\s*false/);
  assert.match(action, /MAX_PASSWORD_ATTEMPTS\s*=\s*3/);
  assert.match(action, /LOCKOUT_MINUTES\s*=\s*30/);
  assert.match(action, /profile_sensitive_password_failed/);
  assert.match(action, /profile_sensitive_password_lockout/);
  assert.match(action, /hibi_profile_sensitive_gate/);
  assert.match(action, /email_confirm:\s*true/);
  assert.match(action, /admin\.auth\.admin\.updateUserById/);
  assert.doesNotMatch(action, /verifyOtp|resend\(|emailRedirectTo/);
  assert.doesNotMatch(action, /console\.(?:log|error)\([^)]*password/i);
});

test("address actions scope reads and mutations to the authenticated owner", async () => {
  const action = await source("../app/actions/addresses.ts");

  assert.match(action, /\.eq\("user_id", userId\)/);
  assert.match(action, /\.eq\("user_id", user\.id\)/);
  assert.match(action, /entry_type", "address"/);
  assert.match(action, /setDefaultAddressAction/);
  assert.match(action, /deleteAddressAction/);
  assert.match(action, /syncPrimaryAddress/);
});

test("primary address synchronizes legacy profile fields without changing checkout code", async () => {
  const action = await source("../app/actions/addresses.ts");
  const checkout = await source("../components/checkout/checkout-form.tsx");

  assert.match(action, /\.from\("users"\)\s*\.update\(/);
  assert.match(action, /postal_code:\s*primary\?\.postalCode/);
  assert.match(checkout, /const profileName = user\?\.name/);
  assert.match(checkout, /const profilePhone = user\?\.phone/);
  assert.match(checkout, /const profileAddress = getMultiLineAddress\(\)/);
  assert.match(checkout, /shippingAddress:/);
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