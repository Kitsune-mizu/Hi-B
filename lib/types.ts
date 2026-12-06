/**
 * Database and Application Types
 * Type definitions for all entities used throughout the application
 */

import type { UserRole, OrderStatus, PaymentMethod, ShippingMethod, NotificationType, SavedPaymentMethodType } from "./constants";

// Database row types (matching schema exactly)
type DatabaseUser = {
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

/**
 * User entity - represents a registered user in the system
 */
export interface User extends Omit<DatabaseUser, 'avatar_url' | 'postal_code'> {
  // Application layer adds convenience fields
  postalCode?: string | null; // camelCase mapping from postal_code
}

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
interface Order {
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
interface OrderItem {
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
