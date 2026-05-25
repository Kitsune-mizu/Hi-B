/**
 * Database and Application Types
 * Type definitions for all entities used throughout the application
 */

import type { UserRole, OrderStatus, PaymentMethod, ShippingMethod, NotificationType, SavedPaymentMethodType } from "./constants";
import { z } from "zod";

// Database row types (matching schema exactly)
export type DatabaseUser = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  avatar_url: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
  country: string | null;
  province: string | null;
  city: string | null;
  district: string | null;
  subdistrict: string | null;
  postal_code: string | null;
  street: string | null;
};

export type DatabaseProduct = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  brand: string | null;
  category: string | null;
  price: number;
  discount_price: number | null;
  stock: number;
  image_url: string | null;
  image_urls: string[] | null;
  tags: string[] | null;
  tax_rate: number;
  payment_methods: PaymentMethod[];
  created_at: string;
  updated_at: string;
};

export type DatabaseOrder = {
  id: string;
  user_id: string | null;
  order_number: string | null;
  total_price: number;
  payment_method: PaymentMethod | null;
  shipping_method: ShippingMethod | null;
  shipping_address: string | null;
  status: OrderStatus;
  cancel_reason: string | null;
  processed_at: string | null;
  invoice_url: string | null;
  created_at: string;
  updated_at: string;
};

export type DatabaseOrderItem = {
  id: string;
  order_id: string;
  product_id: string | null;
  quantity: number;
  price: number;
  created_at: string;
};

export type DatabaseCartItem = {
  id: string;
  user_id: string;
  product_id: string;
  quantity: number;
  created_at: string;
  updated_at: string;
};

export type DatabaseWishlistItem = {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
};

export type DatabaseReview = {
  id: string;
  user_id: string;
  product_id: string;
  order_id: string | null;
  rating: number;
  comment: string | null;
  created_at: string;
  updated_at: string;
};

export type DatabaseNotification = {
  id: string;
  user_id: string;
  title: string | null;
  message: string;
  link: string | null;
  category: string;
  priority: string;
  metadata: Record<string, any> | null;
  read_status: boolean;
  read_at: string | null;
  type: NotificationType;
  created_at: string;
};

export type DatabaseNotificationSettings = {
  id: string;
  user_id: string;
  created_at: string;
  updated_at: string;
};

export type DatabaseAuthLog = {
  id: string;
  email: string;
  activity_type: string;
  metadata: Record<string, any>;
  user_agent: string | null;
  ip_address: string | null;
  created_at: string;
};

/**
 * User entity - represents a registered user in the system
 */
export interface User extends Omit<DatabaseUser, 'avatar_url' | 'postal_code'> {
  // Application layer adds convenience fields
  postalCode?: string | null; // camelCase mapping from postal_code
}

/**
 * Validation schemas using Zod
 */
export const userSchema = z.object({
  id: z.string().uuid(),
  name: z.string().nullable(),
  email: z.string().email().nullable(),
  phone: z.string().nullable(),
  address: z.string().nullable(),
  role: z.enum(['customer', 'admin']),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
});

export const productSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().nullable(),
  brand: z.string().nullable(),
  category: z.string().nullable(),
  price: z.number().min(0),
  discount_price: z.number().nullable(),
  stock: z.number().min(0),
  image_url: z.string().url().nullable(),
  image_urls: z.array(z.string().url()).nullable(),
  tags: z.array(z.string()).nullable(),
  tax_rate: z.number().min(0).max(100),
  payment_methods: z.array(z.enum(['card', 'cod'])),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
});

export const orderSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid().nullable(),
  order_number: z.string().nullable(),
  total_price: z.number().min(0),
  payment_method: z.enum(['card', 'cod']).nullable(),
  shipping_method: z.enum(['standard', 'express', 'overnight']).nullable(),
  shipping_address: z.string().nullable(),
  status: z.enum([
    'pending',
    'processing',
    'confirmed',
    'preparing',
    'shipped',
    'delivered',
    'cancelled',
    'canceled_request',
  ]),
  cancel_reason: z.string().nullable(),
  processed_at: z.string().datetime().nullable(),
  invoice_url: z.string().url().nullable(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
});

/**
 * Product entity - represents a product in the catalog
 */
export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  brand: string | null;
  category: string | null;
  price: number;
  discount_price: number | null;
  stock: number;
  image_url: string | null;
  image_urls: string[] | null;
  tags: string[] | null;
  tax_rate: number; // Percentage (0-100)
  payment_methods: PaymentMethod[]; // Available payment methods for this product
  created_at: string;
  updated_at?: string;
}

/**
 * Order entity - represents a customer order
 */
export interface Order {
  id: string;
  user_id: string | null;
  total_price: number;
  payment_method: PaymentMethod | null;
  shipping_method: ShippingMethod | null;
  shipping_address: string | null;
  status: OrderStatus;
  order_number: string | null; // Unique order number for invoice
  invoice_url: string | null; // URL to invoice/receipt
  created_at: string;
  updated_at?: string;
}

/**
 * Order item - represents a product in an order
 */
export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  quantity: number;
  price: number; // Price at time of purchase
  product?: Product;
}

/**
 * Order with items - order data including associated items
 */
export interface OrderWithItems extends Order {
  order_items: OrderItem[];
}

/**
 * Wishlist item - user's favorited products
 */
export interface WishlistItem {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
  product?: Product;
}

/**
 * Cart item - product in user's shopping cart
 */
export interface CartItem {
  id: string;
  user_id: string;
  product_id: string;
  quantity: number;
  created_at: string;
  updated_at?: string;
  product?: Product;
}

/**
 * Product review - customer review of a product
 */
export interface Review {
  id: string;
  user_id: string;
  product_id: string;
  order_id: string | null;
  rating: number; // 1-5
  comment: string | null;
  created_at: string;
  updated_at?: string;
  user?: Pick<User, "id" | "name">;
}

/**
 * Notification - user notification/message
 */
export interface Notification {
  id: string;
  user_id: string;
  message: string;
  link: string | null;
  read_status: boolean;
  type: NotificationType;
  created_at: string;
}

/**
 * Saved Payment Method - stored payment information for quick checkout
 */
export interface SavedPaymentMethod {
  id: string;
  user_id: string;
  method_type: SavedPaymentMethodType;
  card_number: string | null; // Last 4 digits stored
  card_holder: string | null;
  card_brand: string | null; // Mastercard, Visa, etc.
  expiry_date: string | null; // MM/YY format
  is_default: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}
