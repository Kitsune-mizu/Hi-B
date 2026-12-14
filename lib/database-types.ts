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
  private: {
    Tables: {
      phone_change_reservations: {
        Row: {
          created_at: string
          expires_at: string
          phone_number: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          phone_number: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          phone_number?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_adjust_product_stock_impl: {
        Args: {
          p_movement_type: string
          p_new_stock: number
          p_product_id: string
          p_reason: string
        }
        Returns: Json
      }
      create_order_from_cart_impl: {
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
      get_public_review_authors: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          name: string
        }[]
      }
      is_admin_safe: { Args: Record<PropertyKey, never>; Returns: boolean }
      request_order_cancellation_impl: {
        Args: { p_order_id: string; p_reason: string }
        Returns: boolean
      }
      sync_legacy_primary_address: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      validate_email: { Args: { p_email: string }; Returns: boolean }
      validate_phone: { Args: { p_phone: string }; Returns: boolean }
      validate_price: { Args: { p_price: number }; Returns: boolean }
      validate_rating: { Args: { p_rating: number }; Returns: boolean }
      validate_slug: { Args: { p_slug: string }; Returns: boolean }
      validate_stock: { Args: { p_stock: number }; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  private_admin: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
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
        ComputedFields: never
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
      admin_device_links: {
        Row: {
          browser: string
          device_label: string
          device_type: string
          last_seen_at: string
          linked_at: string
          os: string
          passkey_credential_id: string | null
          passkey_record_id: string | null
          token_hash: string
          session_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          browser?: string
          device_label?: string
          device_type?: string
          last_seen_at?: string
          linked_at?: string
          os?: string
          passkey_credential_id?: string | null
          passkey_record_id?: string | null
          token_hash: string
          session_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          browser?: string
          device_label?: string
          device_type?: string
          last_seen_at?: string
          linked_at?: string
          os?: string
          passkey_credential_id?: string | null
          passkey_record_id?: string | null
          token_hash?: string
          session_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_device_links_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_session_revocations: {
        Row: {
          device_label: string
          revoked_at: string
          revoked_by: string
          session_id: string
          user_id: string
        }
        Insert: {
          device_label?: string
          revoked_at?: string
          revoked_by: string
          session_id: string
          user_id: string
        }
        Update: {
          device_label?: string
          revoked_at?: string
          revoked_by?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_session_revocations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_session_revocations_revoked_by_fkey"
            columns: ["revoked_by"]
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
          metadata: NonNullable<Json>
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          activity_type: string
          created_at?: string
          email: string
          id?: string
          ip_address?: string | null
          metadata?: NonNullable<Json>
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          activity_type?: string
          created_at?: string
          email?: string
          id?: string
          ip_address?: string | null
          metadata?: NonNullable<Json>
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
      customer_account_deletion_audit: {
        Row: {
          deleted_at: string | null
          deleted_user_id: string | null
          email: string
          failure_code: string | null
          id: string
          initiated_by: string
          normalized_email: string
          requested_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          deleted_at?: string | null
          deleted_user_id?: string | null
          email: string
          failure_code?: string | null
          id?: string
          initiated_by: string
          normalized_email: string
          requested_at?: string
          status: string
        }
        Update: {
          deleted_at?: string | null
          deleted_user_id?: string | null
          email?: string
          failure_code?: string | null
          id?: string
          initiated_by?: string
          normalized_email?: string
          requested_at?: string
          status?: string
        }
        Relationships: []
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
        ComputedFields: never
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
          payload: NonNullable<Json>
          resolved_at: string | null
          resolved_by: string | null
          source_job_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts: number
          created_at?: string
          id?: string
          idempotency_key: string
          job_type: string
          last_error: string
          payload?: NonNullable<Json>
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
          payload?: NonNullable<Json>
          resolved_at?: string | null
          resolved_by?: string | null
          source_job_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "integration_dead_letter_queue_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_dead_letter_queue_source_job_id_fkey"
            columns: ["source_job_id"]
            isOneToOne: false
            referencedRelation: "integration_jobs"
            referencedColumns: ["id"]
          },
        ]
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
          payload: NonNullable<Json>
          status: string
          updated_at: string
        }
        ComputedFields: never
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
          payload?: NonNullable<Json>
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
          payload?: NonNullable<Json>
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
        ComputedFields: never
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
          {
            foreignKeyName: "inventory_alert_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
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
        ComputedFields: never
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
        ComputedFields: never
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
      login_history: {
        Row: {
          created_at: string
          id: string
          ip_address: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          ip_address?: string | null
          user_agent?: string | null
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
        Insert: {
          card_brand?: never
          card_holder?: never
          card_holder_name?: string | null
          card_last_four?: string | null
          card_number?: never
          card_type?: string | null
          created_at?: string
          expiry_date?: never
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
          card_brand?: never
          card_holder?: never
          card_holder_name?: string | null
          card_last_four?: string | null
          card_number?: never
          card_type?: string | null
          created_at?: string
          expiry_date?: never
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
      payment_transactions: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          id: string
          last_error: string | null
          last_event_id: string | null
          metadata: NonNullable<Json>
          order_id: string
          provider: string
          provider_payment_intent_id: string | null
          provider_session_id: string | null
          reconciled_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          currency?: string
          id?: string
          last_error?: string | null
          last_event_id?: string | null
          metadata?: NonNullable<Json>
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
          metadata?: NonNullable<Json>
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
          device_link_required: boolean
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
        ComputedFields: never
        Insert: {
          address?: string | null
          avatar_url?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          device_link_required?: boolean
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
          device_link_required?: boolean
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
      admin_adjust_product_stock: {
        Args: {
          p_movement_type: string
          p_new_stock: number
          p_product_id: string
          p_reason: string
        }
        Returns: Json
      }
      is_admin_device_bound_passkey: {
        Args: {
          p_user_id: string
          p_credential_id: string
        }
        Returns: boolean
      }
      get_admin_auth_session_telemetry: {
        Args: { p_user_id: string }
        Returns: {
          session_id: string
          created_at: string
          last_active_at: string
          user_agent: string | null
          ip_address: string | null
        }[]
      }
      is_current_admin_auth_session_active: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      revoke_admin_auth_session: {
        Args: {
          p_user_id: string
          p_session_id: string
          p_current_session_id: string
          p_revoked_by: string
          p_device_label: string
        }
        Returns: boolean
      }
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
      delete_profile_address: {
        Args: { p_address_id: string }
        Returns: boolean
      }
      provision_user: {
        Args: { p_name: string; p_role: string; p_user_id: string }
        Returns: string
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
      release_auth_phone_change: {
        Args: { p_phone_number?: string; p_user_id: string }
        Returns: boolean
      }
      request_order_cancellation: {
        Args: { p_order_id: string; p_reason: string }
        Returns: boolean
      }
      reserve_auth_phone_change: {
        Args: {
          p_phone_number: string
          p_ttl_minutes?: number
          p_user_id: string
        }
        Returns: boolean
      }
      save_profile_address: {
        Args: {
          p_address_id: string
          p_entry_value: string
          p_is_primary: boolean
          p_label: string
        }
        Returns: string
      }
      search_catalog_products: {
        Args: {
          p_brand?: string
          p_category?: string
          p_discount?: string
          p_limit?: number
          p_max_price?: number
          p_min_price?: number
          p_offset?: number
          p_search?: string
          p_sort?: string
          p_stock?: string
        }
        Returns: {
          brand: string
          category: string
          created_at: string
          description: string
          discount_price: number
          effective_price: number
          id: string
          image_url: string
          image_urls: string[]
          name: string
          payment_methods: string[]
          price: number
          relevance_score: number
          slug: string
          stock: number
          tags: string[]
          tax_rate: number
          total_count: number
          updated_at: string
        }[]
      }
      set_primary_profile_address: {
        Args: { p_address_id: string }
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
  private: {
    Enums: {},
  },
  private_admin: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
