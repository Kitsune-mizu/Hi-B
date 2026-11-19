/**
 * Database Types
 * Generated types for Supabase database schema
 */

export type ProfileEntry = Database['public']['Tables']['user_profile_entries']['Row'];

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string
          name: string | null
          email: string | null
          phone: string | null
          address: string | null
          avatar_url: string | null
          role: 'customer' | 'admin'
          created_at: string
          updated_at: string
        }
        Insert: Omit<Database['public']['Tables']['users']['Row'], 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Database['public']['Tables']['users']['Insert']>
      }
      products: {
        Row: {
          id: string
          name: string
          slug: string
          description: string | null
          brand: string | null
          category: string | null
          price: number
          stock: number
          discount_price: number | null
          image_url: string | null
          tags: string[] | null
          tax_rate: number
          payment_methods: ('card' | 'cod')[]
          created_at: string
          updated_at: string
        }
        Insert: Omit<Database['public']['Tables']['products']['Row'], 'id' | 'created_at' | 'updated_at' | 'discount_price'> & {
          discount_price?: number | null
        }
        Update: Partial<Database['public']['Tables']['products']['Insert']>
      }
      orders: {
        Row: {
          id: string
          user_id: string | null
          order_number: string | null
          total_price: number
          subtotal: number | null
          tax_rate: number | null
          tax_amount: number | null
          shipping_amount: number | null
          checkout_idempotency_key: string | null
          stock_deducted_at: string | null
          stock_restored_at: string | null
          payment_method: 'card' | 'cod' | null
          shipping_method: 'standard' | 'express' | 'overnight' | null
          carrier: string
          shipping_address: string | null
          notes: string | null
          status: 'pending' | 'processing' | 'confirmed' | 'preparing' | 'shipped' | 'delivered' | 'cancelled' | 'canceled_request'
          cancel_reason: string | null
          processed_at: string | null
          invoice_url: string | null
          created_at: string
          updated_at: string
        }
        Insert: Omit<Database['public']['Tables']['orders']['Row'], 'id' | 'created_at' | 'updated_at' | 'subtotal' | 'tax_rate' | 'tax_amount' | 'shipping_amount' | 'checkout_idempotency_key' | 'stock_deducted_at' | 'stock_restored_at' | 'notes'> & {
          subtotal?: number | null
          tax_rate?: number | null
          tax_amount?: number | null
          shipping_amount?: number | null
          checkout_idempotency_key?: string | null
          stock_deducted_at?: string | null
          stock_restored_at?: string | null
          notes?: string | null
        }
        Update: Partial<Database['public']['Tables']['orders']['Insert']>
      }
      order_items: {
        Row: {
          id: string
          order_id: string
          product_id: string | null
          quantity: number
          price: number
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['order_items']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['order_items']['Insert']>
      }
      cart: {
        Row: {
          id: string
          user_id: string
          product_id: string
          quantity: number
          created_at: string
          updated_at: string
        }
        Insert: Omit<Database['public']['Tables']['cart']['Row'], 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Database['public']['Tables']['cart']['Insert']>
      }
      wishlist: {
        Row: {
          id: string
          user_id: string
          product_id: string
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['wishlist']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['wishlist']['Insert']>
      }
      reviews: {
        Row: {
          id: string
          user_id: string
          product_id: string
          order_id: string | null
          rating: number
          comment: string | null
          created_at: string
          updated_at: string
        }
        Insert: Omit<Database['public']['Tables']['reviews']['Row'], 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Database['public']['Tables']['reviews']['Insert']>
      }
      notifications: {
        Row: {
          id: string
          user_id: string
          title: string | null
          message: string
          link: string | null
          category: string
          priority: string
          metadata: Json | null
          read_status: boolean
          read_at: string | null
          type: 'info' | 'success' | 'warning' | 'error'
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['notifications']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['notifications']['Insert']>
      }
      notification_settings: {
        Row: {
          id: string
          user_id: string
          created_at: string
          updated_at: string
        }
        Insert: Omit<Database['public']['Tables']['notification_settings']['Row'], 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Database['public']['Tables']['notification_settings']['Insert']>
      }
      auth_logs: {
        Row: {
          id: string
          email: string
          activity_type: string
          metadata: Json
          user_agent: string | null
          ip_address: string | null
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['auth_logs']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['auth_logs']['Insert']>
      }
      user_profile_entries: {
        Row: {
          id: string
          user_id: string
          entry_type: 'phone' | 'address' | 'name'
          entry_value: string
          label: string | null
          is_primary: boolean
          created_at: string
          updated_at: string
        }
        Insert: Omit<Database['public']['Tables']['user_profile_entries']['Row'], 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Database['public']['Tables']['user_profile_entries']['Insert']>
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      is_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_access_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      user_can_access_user: {
        Args: {
          target_user_id: string
        }
        Returns: boolean
      }
      user_owns_cart_item: {
        Args: {
          cart_item_id: string
        }
        Returns: boolean
      }
      create_order_from_cart: {
        Args: {
          p_order_number: string
          p_payment_method: string
          p_shipping_method: string
          p_carrier: string
          p_shipping_address: string
          p_notes: string | null
          p_idempotency_key: string
        }
        Returns: Json
      }
      request_order_cancellation: {
        Args: {
          p_order_id: string
          p_reason: string
        }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
