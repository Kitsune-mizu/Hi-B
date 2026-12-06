/**
 * Generate alphanumeric order IDs like "HB-001A2B"
 * Uses timestamp + random string for unique identifiers
 */

export function generateOrderId(): string {
  // Get timestamp in hex format (compact)
  const timestamp = Date.now().toString(36).toUpperCase();

  // Generate random alphanumeric suffix
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let random = "";
  for (let i = 0; i < 4; i++) {
    random += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  // Combine: HB prefix + timestamp + random
  return `HB-${timestamp.slice(-5)}${random}`;
}
