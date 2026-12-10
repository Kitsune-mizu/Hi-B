export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      admin_audit_log: {
        Row: {
          action: string
          admin_id: string | null
          created_at: string
          id: string
          new_values: Json | null
          old_values: Json | null
          target_resource_id: string | null
          target_resource_type: string | null
          target_user_id: string | null
        }
        Insert: {
          action: string
          admin_id?: string | null
          created_at?: string
          id?: string
          new_values?: Json | null
          old_values?: Json | null
          target_resource_id?: string | null
          target_resource_type?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          admin_id?: string | null
          created_at?: string
          id?: string
          new_values?: Json | null
          old_values?: Json | null
          target_resource_id?: string | null
          target_resource_type?: string | null
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_audit_log_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_audit_log_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      auth_logs: {
        Row: {
          activity_type: string
          created_at: string
          email: string
          id: string
          ip_address: string | null
          metadata: Json
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          activity_type: string
          created_at?: string
          email: string
          id?: string
          ip_address?: string | null
          metadata?: Json
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          activity_type?: string
          created_at?: string
          email?: string
          id?: string
          ip_address?: string | null
          metadata?: Json
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "auth_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      cart: {
        Row: {
          created_at: string
          id: string
          product_id: string
          quantity: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          quantity: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          quantity?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_dead_letter_queue: {
        Row: {
          attempts: number
          created_at: string
          id: string
          idempotency_key: string
          job_type: string
          last_error: string
          payload: Json
          resolved_at: string | null
          resolved_by: string | null
          source_job_id: string | null
        }
        Insert: {
          attempts: number
          created_at?: string
          id?: string
          idempotency_key: string
          job_type: string
          last_error: string
          payload?: Json
          resolved_at?: string | null
          resolved_by?: string | null
          source_job_id?: string | null
        }
        Update: {
          attempts?: number
          created_at?: string
          id?: string
          idempotency_key?: string
          job_type?: string
          last_error?: string
          payload?: Json
          resolved_at?: string | null
          resolved_by?: string | null
          source_job_id?: string | null
        }
        Relationships: []
      }
      integration_jobs: {
        Row: {
          attempts: number
          completed_at: string | null
          created_at: string
          id: string
          idempotency_key: string
          job_type: string
          last_error: string | null
          locked_at: string | null
          max_attempts: number
          next_run_at: string
          payload: Json
          status: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          idempotency_key: string
          job_type: string
          last_error?: string | null
          locked_at?: string | null
          max_attempts?: number
          next_run_at?: string
          payload?: Json
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          idempotency_key?: string
          job_type?: string
          last_error?: string | null
          locked_at?: string | null
          max_attempts?: number
          next_run_at?: string
          payload?: Json
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      inventory_alert_settings: {
        Row: {
          created_at: string
          critical_stock_threshold: number
          id: string
          low_stock_threshold: number
          notify_out_of_stock: boolean
          product_id: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          critical_stock_threshold?: number
          id?: string
          low_stock_threshold?: number
          notify_out_of_stock?: boolean
          product_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          critical_stock_threshold?: number
          id?: string
          low_stock_threshold?: number
          notify_out_of_stock?: boolean
          product_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_alert_settings_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_alert_states: {
        Row: {
          last_alert_state: string
          last_notified_at: string | null
          last_notified_stock: number | null
          product_id: string
          updated_at: string
        }
        Insert: {
          last_alert_state?: string
          last_notified_at?: string | null
          last_notified_stock?: number | null
          product_id: string
          updated_at?: string
        }
        Update: {
          last_alert_state?: string
          last_notified_at?: string | null
          last_notified_stock?: number | null
          product_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_alert_states_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          actor_id: string | null
          created_at: string
          id: string
          movement_type: string
          product_id: string
          quantity_delta: number
          reason: string
          reference_id: string | null
          stock_after: number
          stock_before: number
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: string
          movement_type: string
          product_id: string
          quantity_delta: number
          reason: string
          reference_id?: string | null
          stock_after: number
          stock_before: number
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: string
          movement_type?: string
          product_id?: string
          quantity_delta?: number
          reason?: string
          reference_id?: string | null
          stock_after?: number
          stock_before?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_transactions: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          id: string
          last_error: string | null
          last_event_id: string | null
          metadata: Json
          order_id: string
          provider: string
          provider_payment_intent_id: string | null
          provider_session_id: string | null
          reconciled_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          created_at?: string
          currency?: string
          id?: string
          last_error?: string | null
          last_event_id?: string | null
          metadata?: Json
          order_id: string
          provider?: string
          provider_payment_intent_id?: string | null
          provider_session_id?: string | null
          reconciled_at?: string | null
          status: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          id?: string
          last_error?: string | null
          last_event_id?: string | null
          metadata?: Json
          order_id?: string
          provider?: string
          provider_payment_intent_id?: string | null
          provider_session_id?: string | null
          reconciled_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_transactions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      login_history: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "login_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_settings: {
        Row: {
          app_low_stock: boolean | null
          app_new_order: boolean | null
          app_order_confirmed: boolean | null
          app_order_delivered: boolean | null
          app_order_preparing: boolean | null
          app_order_shipped: boolean | null
          app_product_update: boolean | null
          app_promotional: boolean | null
          communication_language: string | null
          created_at: string
          email_frequency: string | null
          email_low_stock: boolean | null
          email_new_order: boolean | null
          email_order_confirmed: boolean | null
          email_order_delivered: boolean | null
          email_order_preparing: boolean | null
          email_order_shipped: boolean | null
          email_product_update: boolean | null
          email_promotional: boolean | null
          id: string
          newsletter_subscribed: boolean | null
          push_orders: boolean | null
          push_promotions: boolean | null
          updated_at: string
          user_id: string
        }
        Insert: {
          app_low_stock?: boolean | null
          app_new_order?: boolean | null
          app_order_confirmed?: boolean | null
          app_order_delivered?: boolean | null
          app_order_preparing?: boolean | null
          app_order_shipped?: boolean | null
          app_product_update?: boolean | null
          app_promotional?: boolean | null
          communication_language?: string | null
          created_at?: string
          email_frequency?: string | null
          email_low_stock?: boolean | null
          email_new_order?: boolean | null
          email_order_confirmed?: boolean | null
          email_order_delivered?: boolean | null
          email_order_preparing?: boolean | null
          email_order_shipped?: boolean | null
          email_product_update?: boolean | null
          email_promotional?: boolean | null
          id?: string
          newsletter_subscribed?: boolean | null
          push_orders?: boolean | null
          push_promotions?: boolean | null
          updated_at?: string
          user_id: string
        }
        Update: {
          app_low_stock?: boolean | null
          app_new_order?: boolean | null
          app_order_confirmed?: boolean | null
          app_order_delivered?: boolean | null
          app_order_preparing?: boolean | null
          app_order_shipped?: boolean | null
          app_product_update?: boolean | null
          app_promotional?: boolean | null
          communication_language?: string | null
          created_at?: string
          email_frequency?: string | null
          email_low_stock?: boolean | null
          email_new_order?: boolean | null
          email_order_confirmed?: boolean | null
          email_order_delivered?: boolean | null
          email_order_preparing?: boolean | null
          email_order_shipped?: boolean | null
          email_product_update?: boolean | null
          email_promotional?: boolean | null
          id?: string
          newsletter_subscribed?: boolean | null
          push_orders?: boolean | null
          push_promotions?: boolean | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          category: string | null
          created_at: string
          id: string
          link: string | null
          message: string
          metadata: Json | null
          priority: string | null
          read_at: string | null
          read_status: boolean
          title: string | null
          type: string | null
          user_id: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          id?: string
          link?: string | null
          message: string
          metadata?: Json | null
          priority?: string | null
          read_at?: string | null
          read_status?: boolean
          title?: string | null
          type?: string | null
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          id?: string
          link?: string | null
          message?: string
          metadata?: Json | null
          priority?: string | null
          read_at?: string | null
          read_status?: boolean
          title?: string | null
          type?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          order_id: string
          price: number
          product_id: string | null
          product_name_snapshot: string
          quantity: number
        }
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          price: number
          product_id?: string | null
          product_name_snapshot: string
          quantity: number
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          price?: number
          product_id?: string | null
          product_name_snapshot?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          cancel_reason: string | null
          carrier: string
          checkout_idempotency_key: string | null
          created_at: string
          currency: string
          id: string
          invoice_url: string | null
          notes: string | null
          order_number: string
          payment_method: string
          processed_at: string | null
          shipping_address: string
          shipping_amount: number | null
          shipping_method: string
          status: string
          stock_deducted_at: string | null
          stock_restored_at: string | null
          subtotal: number | null
          tax_amount: number | null
          tax_rate: number | null
          total_price: number
          tracking_number: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          cancel_reason?: string | null
          carrier: string
          checkout_idempotency_key?: string | null
          created_at?: string
          currency?: string
          id?: string
          invoice_url?: string | null
          notes?: string | null
          order_number: string
          payment_method: string
          processed_at?: string | null
          shipping_address: string
          shipping_amount?: number | null
          shipping_method: string
          status?: string
          stock_deducted_at?: string | null
          stock_restored_at?: string | null
          subtotal?: number | null
          tax_amount?: number | null
          tax_rate?: number | null
          total_price: number
          tracking_number?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          cancel_reason?: string | null
          carrier?: string
          checkout_idempotency_key?: string | null
          created_at?: string
          currency?: string
          id?: string
          invoice_url?: string | null
          notes?: string | null
          order_number?: string
          payment_method?: string
          processed_at?: string | null
          shipping_address?: string
          shipping_amount?: number | null
          shipping_method?: string
          status?: string
          stock_deducted_at?: string | null
          stock_restored_at?: string | null
          subtotal?: number | null
          tax_amount?: number | null
          tax_rate?: number | null
          total_price?: number
          tracking_number?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      password_history: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "password_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_methods: {
        Row: {
          card_brand: string | null
          card_holder: string | null
          card_holder_name: string | null
          card_last_four: string | null
          card_number: string | null
          card_type: string | null
          created_at: string
          expiry_date: string | null
          expiry_month: number | null
          expiry_year: number | null
          id: string
          is_active: boolean
          is_default: boolean
          method_type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          card_brand?: string | null
          card_holder?: string | null
          card_holder_name?: string | null
          card_last_four?: string | null
          card_number?: string | null
          card_type?: string | null
          created_at?: string
          expiry_date?: string | null
          expiry_month?: number | null
          expiry_year?: number | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          method_type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          card_brand?: string | null
          card_holder?: string | null
          card_holder_name?: string | null
          card_last_four?: string | null
          card_number?: string | null
          card_type?: string | null
          created_at?: string
          expiry_date?: string | null
          expiry_month?: number | null
          expiry_year?: number | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          method_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_methods_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          brand: string | null
          category: string | null
          created_at: string
          description: string | null
          discount_price: number | null
          id: string
          image_url: string | null
          image_urls: string[] | null
          is_active: boolean
          name: string
          payment_methods: string[] | null
          price: number
          slug: string
          stock: number
          tags: string[] | null
          tax_rate: number | null
          updated_at: string
        }
        Insert: {
          brand?: string | null
          category?: string | null
          created_at?: string
          description?: string | null
          discount_price?: number | null
          id?: string
          image_url?: string | null
          image_urls?: string[] | null
          is_active?: boolean
          name: string
          payment_methods?: string[] | null
          price: number
          slug: string
          stock?: number
          tags?: string[] | null
          tax_rate?: number | null
          updated_at?: string
        }
        Update: {
          brand?: string | null
          category?: string | null
          created_at?: string
          description?: string | null
          discount_price?: number | null
          id?: string
          image_url?: string | null
          image_urls?: string[] | null
          is_active?: boolean
          name?: string
          payment_methods?: string[] | null
          price?: number
          slug?: string
          stock?: number
          tags?: string[] | null
          tax_rate?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          is_anonymous: boolean
          order_id: string | null
          product_id: string
          rating: number
          updated_at: string
          user_id: string
        }
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          is_anonymous?: boolean
          order_id?: string | null
          product_id: string
          rating: number
          updated_at?: string
          user_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          is_anonymous?: boolean
          order_id?: string | null
          product_id?: string
          rating?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_profile_entries: {
        Row: {
          created_at: string
          entry_type: string
          entry_value: string
          id: string
          is_primary: boolean
          label: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          entry_type: string
          entry_value: string
          id?: string
          is_primary?: boolean
          label?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          entry_type?: string
          entry_value?: string
          id?: string
          is_primary?: boolean
          label?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_profile_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          address: string | null
          avatar_url: string | null
          city: string | null
          country: string | null
          created_at: string
          district: string | null
          email: string
          id: string
          name: string | null
          phone: string | null
          postal_code: string | null
          province: string | null
          role: string
          street: string | null
          subdistrict: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          avatar_url?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          district?: string | null
          email: string
          id: string
          name?: string | null
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          role?: string
          street?: string | null
          subdistrict?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          avatar_url?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          district?: string | null
          email?: string
          id?: string
          name?: string | null
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          role?: string
          street?: string | null
          subdistrict?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      wishlist: {
        Row: {
          created_at: string
          id: string
          product_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlist_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wishlist_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      review_authors: {
        Row: {
          id: string | null
          name: string | null
        }
        Relationships: []
      }
      saved_payment_methods: {
        Row: {
          card_brand: string | null
          card_holder: string | null
          card_holder_name: string | null
          card_number: string | null
          card_type: string | null
          created_at: string | null
          expiry_date: string | null
          expiry_month: number | null
          expiry_year: number | null
          id: string | null
          is_active: boolean | null
          is_default: boolean | null
          method_type: string | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          card_brand?: string | null
          card_holder?: string | null
          card_holder_name?: string | null
          card_number?: string | null
          card_type?: string | null
          created_at?: string | null
          expiry_date?: string | null
          expiry_month?: number | null
          expiry_year?: number | null
          id?: string | null
          is_active?: boolean | null
          is_default?: boolean | null
          method_type?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          card_brand?: string | null
          card_holder?: string | null
          card_holder_name?: string | null
          card_number?: string | null
          card_type?: string | null
          created_at?: string | null
          expiry_date?: string | null
          expiry_month?: number | null
          expiry_year?: number | null
          id?: string | null
          is_active?: boolean | null
          is_default?: boolean | null
          method_type?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_methods_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      create_order_from_cart: {
        Args: {
          p_carrier: string
          p_idempotency_key: string
          p_notes: string
          p_order_number: string
          p_payment_method: string
          p_shipping_address: string
          p_shipping_method: string
        }
        Returns: Json
      }
      save_profile_address: {
        Args: {
          p_address_id: string | null
          p_entry_value: string
          p_is_primary: boolean
          p_label: string | null
        }
        Returns: string
      }
      set_primary_profile_address: {
        Args: { p_address_id: string }
        Returns: boolean
      }
      delete_profile_address: {
        Args: { p_address_id: string }
        Returns: boolean
      }
      provision_user: {
        Args: { p_name: string; p_role: string; p_user_id: string }
        Returns: string
      }
      request_order_cancellation: {
        Args: { p_order_id: string; p_reason: string }
        Returns: boolean
      }
      record_auth_security_attempt: {
        Args: {
          p_email: string
          p_lockout_minutes: number
          p_max_attempts: number
          p_outcome: string
          p_scope: string
          p_user_id: string
        }
        Returns: Json
      }
      reserve_auth_phone_change: {
        Args: {
          p_phone_number: string
          p_ttl_minutes?: number
          p_user_id: string
        }
        Returns: boolean
      }
      release_auth_phone_change: {
        Args: {
          p_phone_number?: string | null
          p_user_id: string
        }
        Returns: boolean
      }
      admin_adjust_product_stock: {
        Args: {
          p_movement_type: string
          p_new_stock: number
          p_product_id: string
          p_reason: string
        }
        Returns: Json
      }
      search_catalog_products: {
        Args: {
          p_brand?: string | null
          p_category?: string | null
          p_discount?: string | null
          p_limit?: number
          p_max_price?: number | null
          p_min_price?: number | null
          p_offset?: number
          p_search?: string | null
          p_sort?: string | null
          p_stock?: string | null
        }
        Returns: {
          brand: string | null
          category: string | null
          created_at: string
          description: string | null
          discount_price: number | null
          effective_price: number
          id: string
          image_url: string | null
          image_urls: string[] | null
          name: string
          payment_methods: string[] | null
          price: number
          relevance_score: number
          slug: string
          stock: number
          tags: string[] | null
          tax_rate: number | null
          total_count: number
          updated_at: string
        }[]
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

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const