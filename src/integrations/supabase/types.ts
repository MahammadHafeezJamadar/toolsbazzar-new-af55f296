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
      announcements: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          message: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          message: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          message?: string
        }
        Relationships: []
      }
      device_sessions: {
        Row: {
          browser: string | null
          created_at: string
          device_type: string | null
          email: string
          id: string
          last_seen: string
          os: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          browser?: string | null
          created_at?: string
          device_type?: string | null
          email: string
          id?: string
          last_seen?: string
          os?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          browser?: string | null
          created_at?: string
          device_type?: string | null
          email?: string
          id?: string
          last_seen?: string
          os?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      finance_period_transactions: {
        Row: {
          amount: number
          created_at: string
          date: string
          id: string
          label: string | null
          original_created_at: string | null
          original_id: string | null
          period_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          date: string
          id?: string
          label?: string | null
          original_created_at?: string | null
          original_id?: string | null
          period_id: string
          type: string
        }
        Update: {
          amount?: number
          created_at?: string
          date?: string
          id?: string
          label?: string | null
          original_created_at?: string | null
          original_id?: string | null
          period_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_period_transactions_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "finance_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_periods: {
        Row: {
          archived_at: string
          created_at: string
          end_date: string | null
          final_balance: number
          id: string
          start_date: string | null
          total_expenses: number
          total_income: number
          total_transactions: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string
          created_at?: string
          end_date?: string | null
          final_balance?: number
          id?: string
          start_date?: string | null
          total_expenses?: number
          total_income?: number
          total_transactions?: number
        }
        Update: {
          archived_at?: string
          created_at?: string
          end_date?: string | null
          final_balance?: number
          id?: string
          start_date?: string | null
          total_expenses?: number
          total_income?: number
          total_transactions?: number
        }
        Relationships: []
      }
      global_settings: {
        Row: {
          id: string
          key: string
          updated_at: string
          value: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          key: string
          updated_at?: string
          value?: string | null
        }
        Update: {
          id?: string
          key?: string
          updated_at?: string
          value?: string | null
        }
        Relationships: []
      }
      google_ai_accounts: {
        Row: {
          assigned_at: string | null
          created_at: string
          credits_exhausted: boolean
          enabled: boolean
          gmail: string
          id: string
          password: string
          start_date: string
          subscription_start_date: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string | null
          created_at?: string
          credits_exhausted?: boolean
          enabled?: boolean
          gmail: string
          id?: string
          password?: string
          start_date?: string
          subscription_start_date?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          assigned_at?: string | null
          created_at?: string
          credits_exhausted?: boolean
          enabled?: boolean
          gmail?: string
          id?: string
          password?: string
          start_date?: string
          subscription_start_date?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      marketplace_banners: {
        Row: {
          button_text: string
          button_url: string
          created_at: string
          ends_at: string | null
          id: string
          image_url: string | null
          is_active: boolean
          sort_order: number
          starts_at: string | null
          subtitle: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          button_text?: string
          button_url?: string
          created_at?: string
          ends_at?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          sort_order?: number
          starts_at?: string | null
          subtitle?: string
          title: string
          updated_at?: string
        }
        Update: {
          button_text?: string
          button_url?: string
          created_at?: string
          ends_at?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          sort_order?: number
          starts_at?: string | null
          subtitle?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      marketplace_categories: {
        Row: {
          created_at: string
          description: string
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      marketplace_coupons: {
        Row: {
          code: string
          created_at: string
          discount_type: string
          discount_value: number
          expires_at: string | null
          id: string
          is_active: boolean
          max_discount: number | null
          starts_at: string | null
          updated_at: string
          usage_count: number
          usage_limit: number | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          discount_type: string
          discount_value: number
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_discount?: number | null
          starts_at?: string | null
          updated_at?: string
          usage_count?: number
          usage_limit?: number | null
        }
        Update: {
          code?: string
          created_at?: string
          discount_type?: string
          discount_value?: number
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_discount?: number | null
          starts_at?: string | null
          updated_at?: string
          usage_count?: number
          usage_limit?: number | null
        }
        Relationships: []
      }
      marketplace_deliveries: {
        Row: {
          delivered_at: string
          delivered_by: string | null
          delivery_content: string
          id: string
          order_id: string
          order_item_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          delivered_at?: string
          delivered_by?: string | null
          delivery_content: string
          id?: string
          order_id: string
          order_item_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          delivered_at?: string
          delivered_by?: string | null
          delivery_content?: string
          id?: string
          order_id?: string
          order_item_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_deliveries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "marketplace_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_deliveries_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "marketplace_order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_order_items: {
        Row: {
          created_at: string
          id: string
          order_id: string
          product_id: string | null
          product_name: string
          product_sku: string | null
          quantity: number
          unit_price: number
          validity_days: number | null
          variant_id: string | null
          variant_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          product_id?: string | null
          product_name: string
          product_sku?: string | null
          quantity: number
          unit_price: number
          validity_days?: number | null
          variant_id?: string | null
          variant_name?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          product_id?: string | null
          product_name?: string
          product_sku?: string | null
          quantity?: number
          unit_price?: number
          validity_days?: number | null
          variant_id?: string | null
          variant_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "marketplace_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "marketplace_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "marketplace_product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_orders: {
        Row: {
          coupon_code: string | null
          created_at: string
          customer_email: string
          customer_name: string
          customer_phone: string | null
          discount_total: number
          id: string
          inventory_released: boolean
          order_number: string
          payment_method: string
          payment_reference: string | null
          payment_screenshot_path: string | null
          payment_status: string
          payment_submitted_at: string | null
          status: string
          subtotal: number
          total: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coupon_code?: string | null
          created_at?: string
          customer_email: string
          customer_name: string
          customer_phone?: string | null
          discount_total?: number
          id?: string
          inventory_released?: boolean
          order_number?: string
          payment_method?: string
          payment_reference?: string | null
          payment_screenshot_path?: string | null
          payment_status?: string
          payment_submitted_at?: string | null
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          coupon_code?: string | null
          created_at?: string
          customer_email?: string
          customer_name?: string
          customer_phone?: string | null
          discount_total?: number
          id?: string
          inventory_released?: boolean
          order_number?: string
          payment_method?: string
          payment_reference?: string | null
          payment_screenshot_path?: string | null
          payment_status?: string
          payment_submitted_at?: string | null
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      marketplace_payment_review_notes: {
        Row: {
          notes: string
          order_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          notes?: string
          order_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          notes?: string
          order_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_payment_review_notes_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "marketplace_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_product_variants: {
        Row: {
          compare_at_price: number | null
          created_at: string
          id: string
          name: string
          price: number
          product_id: string
          sku: string | null
          sort_order: number
          stock_quantity: number | null
          updated_at: string
          validity_days: number | null
        }
        ComputedFields: never
        Insert: {
          compare_at_price?: number | null
          created_at?: string
          id?: string
          name: string
          price: number
          product_id: string
          sku?: string | null
          sort_order?: number
          stock_quantity?: number | null
          updated_at?: string
          validity_days?: number | null
        }
        Update: {
          compare_at_price?: number | null
          created_at?: string
          id?: string
          name?: string
          price?: number
          product_id?: string
          sku?: string | null
          sort_order?: number
          stock_quantity?: number | null
          updated_at?: string
          validity_days?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "marketplace_products"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_products: {
        Row: {
          category_id: string | null
          compare_at_price: number | null
          created_at: string
          created_by: string | null
          description_html: string
          featured: boolean
          gallery_urls: string[]
          id: string
          image_url: string | null
          name: string
          price: number
          short_description: string
          sku: string | null
          slug: string
          status: string
          stock_quantity: number | null
          tags: string[]
          updated_at: string
          validity_days: number | null
          warranty_details: string | null
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          compare_at_price?: number | null
          created_at?: string
          created_by?: string | null
          description_html?: string
          featured?: boolean
          gallery_urls?: string[]
          id?: string
          image_url?: string | null
          name: string
          price?: number
          short_description?: string
          sku?: string | null
          slug: string
          status?: string
          stock_quantity?: number | null
          tags?: string[]
          updated_at?: string
          validity_days?: number | null
          warranty_details?: string | null
        }
        Update: {
          category_id?: string | null
          compare_at_price?: number | null
          created_at?: string
          created_by?: string | null
          description_html?: string
          featured?: boolean
          gallery_urls?: string[]
          id?: string
          image_url?: string | null
          name?: string
          price?: number
          short_description?: string
          sku?: string | null
          slug?: string
          status?: string
          stock_quantity?: number | null
          tags?: string[]
          updated_at?: string
          validity_days?: number | null
          warranty_details?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "marketplace_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_storefront_settings: {
        Row: {
          id: string
          is_public: boolean
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_public?: boolean
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          id?: string
          is_public?: boolean
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      profiles: {
        Row: {
          api_key: string | null
          city: string | null
          cookies_json: Json | null
          country: string | null
          created_at: string | null
          credits_total: number
          credits_used: number
          credits_used_today: number
          daily_credits_limit: number
          email: string
          expiry_date: string | null
          google_email: string | null
          google_password: string | null
          heygen_cookies: Json | null
          id: string
          is_admin: boolean | null
          last_reset_date: string
          mobile_number: string | null
          name: string | null
          pin_code: string | null
          plan: string | null
          plan_start_date: string | null
          private_plan_enabled: boolean
          referral_code: string | null
          referred_by: string | null
          reminder_sent: boolean
          state: string | null
          street_address: string | null
          subscription_active: boolean | null
          updated_at: string | null
          video_remaining: number
          video_updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          api_key?: string | null
          city?: string | null
          cookies_json?: Json | null
          country?: string | null
          created_at?: string | null
          credits_total?: number
          credits_used?: number
          credits_used_today?: number
          daily_credits_limit?: number
          email: string
          expiry_date?: string | null
          google_email?: string | null
          google_password?: string | null
          heygen_cookies?: Json | null
          id?: string
          is_admin?: boolean | null
          last_reset_date?: string
          mobile_number?: string | null
          name?: string | null
          pin_code?: string | null
          plan?: string | null
          plan_start_date?: string | null
          private_plan_enabled?: boolean
          referral_code?: string | null
          referred_by?: string | null
          reminder_sent?: boolean
          state?: string | null
          street_address?: string | null
          subscription_active?: boolean | null
          updated_at?: string | null
          video_remaining?: number
          video_updated_at?: string | null
        }
        Update: {
          api_key?: string | null
          city?: string | null
          cookies_json?: Json | null
          country?: string | null
          created_at?: string | null
          credits_total?: number
          credits_used?: number
          credits_used_today?: number
          daily_credits_limit?: number
          email?: string
          expiry_date?: string | null
          google_email?: string | null
          google_password?: string | null
          heygen_cookies?: Json | null
          id?: string
          is_admin?: boolean | null
          last_reset_date?: string
          mobile_number?: string | null
          name?: string | null
          pin_code?: string | null
          plan?: string | null
          plan_start_date?: string | null
          private_plan_enabled?: boolean
          referral_code?: string | null
          referred_by?: string | null
          reminder_sent?: boolean
          state?: string | null
          street_address?: string | null
          subscription_active?: boolean | null
          updated_at?: string | null
          video_remaining?: number
          video_updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          created_at: string
          credits_awarded: number
          id: string
          referred_id: string
          referrer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits_awarded?: number
          id?: string
          referred_id: string
          referrer_id: string
        }
        Update: {
          created_at?: string
          credits_awarded?: number
          id?: string
          referred_id?: string
          referrer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      security_events: {
        Row: {
          created_at: string | null
          device_brand: string | null
          device_info: string | null
          event: string | null
          id: string
          new_uuid: string | null
          old_uuid: string | null
          resolved: boolean | null
          resolved_at: string | null
          resolved_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          device_brand?: string | null
          device_info?: string | null
          event?: string | null
          id?: string
          new_uuid?: string | null
          old_uuid?: string | null
          resolved?: boolean | null
          resolved_at?: string | null
          resolved_by?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          device_brand?: string | null
          device_info?: string | null
          event?: string | null
          id?: string
          new_uuid?: string | null
          old_uuid?: string | null
          resolved?: boolean | null
          resolved_at?: string | null
          resolved_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount: number
          created_at: string
          date: string
          id: string
          label: string | null
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          date: string
          id?: string
          label?: string | null
          type: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          date?: string
          id?: string
          label?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: string
          user_id: string
        }
        Update: {
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      user_sessions: {
        Row: {
          device_brand: string | null
          device_id: string
          device_info: string
          device_name: string
          device_number: number | null
          device_type: string
          email: string
          id: string
          ip_address: string | null
          is_active: boolean
          last_active_time: string
          login_count: number
          login_source: string | null
          login_time: string
          stable_fingerprint: string | null
          triggered_lockout: boolean | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          device_brand?: string | null
          device_id: string
          device_info: string
          device_name?: string
          device_number?: number | null
          device_type?: string
          email: string
          id?: string
          ip_address?: string | null
          is_active?: boolean
          last_active_time?: string
          login_count?: number
          login_source?: string | null
          login_time?: string
          stable_fingerprint?: string | null
          triggered_lockout?: boolean | null
          user_id: string
        }
        Update: {
          device_brand?: string | null
          device_id?: string
          device_info?: string
          device_name?: string
          device_number?: number | null
          device_type?: string
          email?: string
          id?: string
          ip_address?: string | null
          is_active?: boolean
          last_active_time?: string
          login_count?: number
          login_source?: string | null
          login_time?: string
          stable_fingerprint?: string | null
          triggered_lockout?: boolean | null
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      archive_finance_period: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      create_marketplace_order: {
        Args: {
          p_coupon_code?: string
          p_customer_email: string
          p_customer_name: string
          p_customer_phone?: string
          p_items: Json
        }
        Returns: Json
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      process_referral: {
        Args: { new_user_id: string; referral_code_input: string }
        Returns: undefined
      }
      reorder_marketplace_categories: {
        Args: { p_ordered_ids: string[] }
        Returns: boolean
      }
      replace_user_gmail: {
        Args: { p_new_id: string; p_old_id: string; p_user_id: string }
        Returns: undefined
      }
      reset_daily_credit_usage: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      review_marketplace_payment: {
        Args: {
          p_decision: string
          p_internal_notes?: string
          p_order_id: string
        }
        Returns: boolean
      }
      save_marketplace_product: {
        Args: { p_product: Json; p_product_id: string; p_variants: Json }
        Returns: string
      }
      submit_marketplace_payment_reference:
        | {
            Args: { p_order_id: string; p_reference: string }
            Returns: boolean
          }
        | {
            Args: {
              p_order_id: string
              p_reference: string
              p_screenshot_path: string
            }
            Returns: boolean
          }
      update_marketplace_order: {
        Args: {
          p_order_id: string
          p_payment_reference?: string
          p_payment_status: string
          p_status: string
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
