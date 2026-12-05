/**
 * Application-wide constants and enumerations
 * Centralized reference for all static values, status codes, and configuration
 */

// Order Status Types
export const ORDER_STATUSES = {
  PENDING: "pending",
  PROCESSING: "processing",
  CONFIRMED: "confirmed",
  PREPARING: "preparing",
  SHIPPED: "shipped",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
  CANCELED_REQUEST: "canceled_request",
} as const;

export type OrderStatus =
  typeof ORDER_STATUSES[keyof typeof ORDER_STATUSES];

// User Roles
export const USER_ROLES = {
  CUSTOMER: "customer",
  ADMIN: "admin",
} as const;

export type UserRole =
  typeof USER_ROLES[keyof typeof USER_ROLES];

// Payment Methods
const PAYMENT_METHODS = {
  CARD: "card",
  COD: "cod",
} as const;

export type PaymentMethod =
  typeof PAYMENT_METHODS[keyof typeof PAYMENT_METHODS];

// Payment Method Types
const PAYMENT_METHOD_TYPES = {
  CARD: "card",
  BANK_ACCOUNT: "bank_account",
} as const;

export type SavedPaymentMethodType =
  typeof PAYMENT_METHOD_TYPES[keyof typeof PAYMENT_METHOD_TYPES];

// Shipping Methods
const SHIPPING_METHODS = {
  STANDARD: "standard",
  EXPRESS: "express",
  OVERNIGHT: "overnight",
} as const;

export type ShippingMethod =
  typeof SHIPPING_METHODS[keyof typeof SHIPPING_METHODS];

// Notification Types
const NOTIFICATION_TYPES = {
  ORDER_CONFIRMED: "order_confirmed",
  SHIPMENT_UPDATE: "shipment_update",
  DELIVERY_UPDATE: "delivery_update",
  REVIEW_REQUEST: "review_request",
  PROMOTION: "promotion",
  SYSTEM_MESSAGE: "system_message",
} as const;

export type NotificationType =
  typeof NOTIFICATION_TYPES[keyof typeof NOTIFICATION_TYPES];

// Product Brands
export const PRODUCT_BRANDS = [
  "TSUKIKAGE",
  "YORUMORI",
  "ASTRALUNE",
  "NEBULORA",
  "VERDANTH",
  "THUNDERWOOD",
  "HOSHIKAGE",
  "MYSTHAVEN",
  "Hikaru Bouken",
] as const;

// ❌ ERROR (khusus error saja)
export const ERROR_MESSAGES = {
  UNAUTHORIZED: "You are not authorized to perform this action",
  PRODUCT_NOT_FOUND: "Product not found",
  CART_EMPTY: "Your cart is empty",
  ORDER_NOT_FOUND: "Order not found",
  USER_NOT_FOUND: "User not found",
  INVALID_EMAIL: "Invalid email address",
  INVALID_PASSWORD: "Password must be at least 8 characters",
  EMAIL_ALREADY_EXISTS: "Email already in use",
  PAYMENT_FAILED: "Payment processing failed",
  INSUFFICIENT_STOCK: "Insufficient stock available",
  NETWORK_ERROR: "Network error. Please try again",
} as const;

// SUCCESS (✅ use this in cart.ts)
export const SUCCESS_MESSAGES = {
  PROFILE_UPDATED: "Profile updated successfully",
  CART_ITEM_ADDED: "Item added to cart",
  CART_ITEM_REMOVED: "Item removed from cart",
  ORDER_PLACED: "Order placed successfully",
  WISHLIST_ITEM_ADDED: "Item added to wishlist",
  WISHLIST_ITEM_REMOVED: "Item removed from wishlist",
  PASSWORD_CHANGED: "Password changed successfully",
} as const;