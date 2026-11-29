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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      activity_logs: {
        Row: {
          action_type: string
          created_at: string
          description: string | null
          id: string
          metadata: Json | null
          related_entity_id: string | null
          related_entity_type: string | null
          user_name: string
        }
        Insert: {
          action_type: string
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json | null
          related_entity_id?: string | null
          related_entity_type?: string | null
          user_name?: string
        }
        Update: {
          action_type?: string
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json | null
          related_entity_id?: string | null
          related_entity_type?: string | null
          user_name?: string
        }
        Relationships: []
      }
      areas: {
        Row: {
          city_id: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          pincode: string | null
          sort_order: number
        }
        Insert: {
          city_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          pincode?: string | null
          sort_order?: number
        }
        Update: {
          city_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          pincode?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "areas_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      change_logs: {
        Row: {
          changed_by: string
          created_at: string
          entity_id: string
          entity_type: string
          field_name: string
          id: string
          new_value: string | null
          old_value: string | null
          reason: string
        }
        Insert: {
          changed_by?: string
          created_at?: string
          entity_id: string
          entity_type: string
          field_name: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          reason: string
        }
        Update: {
          changed_by?: string
          created_at?: string
          entity_id?: string
          entity_type?: string
          field_name?: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          reason?: string
        }
        Relationships: []
      }
      cities: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          sort_order: number
          state_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
          state_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          state_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cities_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      client_maid_assignments: {
        Row: {
          agreed_salary: number | null
          client_id: string
          created_at: string | null
          end_date: string | null
          id: string
          maid_id: string
          notes: string | null
          service_type: string | null
          start_date: string | null
          status: string | null
        }
        Insert: {
          agreed_salary?: number | null
          client_id: string
          created_at?: string | null
          end_date?: string | null
          id?: string
          maid_id: string
          notes?: string | null
          service_type?: string | null
          start_date?: string | null
          status?: string | null
        }
        Update: {
          agreed_salary?: number | null
          client_id?: string
          created_at?: string | null
          end_date?: string | null
          id?: string
          maid_id?: string
          notes?: string | null
          service_type?: string | null
          start_date?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cma_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cma_maid_id_fkey"
            columns: ["maid_id"]
            isOneToOne: false
            referencedRelation: "maids"
            referencedColumns: ["id"]
          },
        ]
      }
      client_replacements: {
        Row: {
          client_id: string
          cost_impact: number | null
          created_at: string | null
          days_since_last_replacement: number | null
          id: string
          new_maid_id: string | null
          notes: string | null
          old_maid_id: string | null
          reason: string | null
          replacement_date: string | null
          requested_by: string | null
          satisfaction_rating: number | null
          share_id: string | null
        }
        Insert: {
          client_id: string
          cost_impact?: number | null
          created_at?: string | null
          days_since_last_replacement?: number | null
          id?: string
          new_maid_id?: string | null
          notes?: string | null
          old_maid_id?: string | null
          reason?: string | null
          replacement_date?: string | null
          requested_by?: string | null
          satisfaction_rating?: number | null
          share_id?: string | null
        }
        Update: {
          client_id?: string
          cost_impact?: number | null
          created_at?: string | null
          days_since_last_replacement?: number | null
          id?: string
          new_maid_id?: string | null
          notes?: string | null
          old_maid_id?: string | null
          reason?: string | null
          replacement_date?: string | null
          requested_by?: string | null
          satisfaction_rating?: number | null
          share_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_replacements_share_id_fkey"
            columns: ["share_id"]
            isOneToOne: false
            referencedRelation: "profile_shares"
            referencedColumns: ["id"]
          },
        ]
      }
      client_requirements: {
        Row: {
          assigned_maid_id: string | null
          baby_age: string | null
          budget_max: number
          budget_min: number
          client_id: string
          cook_details: Json | null
          created_at: string
          duration_unit: string | null
          duration_value: number | null
          end_time: string | null
          family_members: number | null
          has_pets: boolean | null
          hiring_address_area: string | null
          hiring_address_building: string | null
          hiring_address_city: string | null
          hiring_address_country: string | null
          hiring_address_flat: string | null
          hiring_address_landmark: string | null
          hiring_address_pincode: string | null
          hiring_address_state: string | null
          hiring_address_type: string | null
          hiring_timeline: string | null
          hours_needed: string
          house_type: string | null
          id: string
          lead_heat: string | null
          location: string
          need_by_date: string | null
          needs_worker_type: string | null
          notes: string | null
          pet_count: number | null
          pet_counts: Json | null
          pet_types: string[] | null
          pipeline_reason: string | null
          pipeline_stage: string | null
          service_type: string
          skills: Json | null
          start_time: string | null
          status: string
          stay_type: string | null
          updated_at: string
          urgency: string | null
          work_type: string
        }
        Insert: {
          assigned_maid_id?: string | null
          baby_age?: string | null
          budget_max?: number
          budget_min?: number
          client_id: string
          cook_details?: Json | null
          created_at?: string
          duration_unit?: string | null
          duration_value?: number | null
          end_time?: string | null
          family_members?: number | null
          has_pets?: boolean | null
          hiring_address_area?: string | null
          hiring_address_building?: string | null
          hiring_address_city?: string | null
          hiring_address_country?: string | null
          hiring_address_flat?: string | null
          hiring_address_landmark?: string | null
          hiring_address_pincode?: string | null
          hiring_address_state?: string | null
          hiring_address_type?: string | null
          hiring_timeline?: string | null
          hours_needed?: string
          house_type?: string | null
          id?: string
          lead_heat?: string | null
          location?: string
          need_by_date?: string | null
          needs_worker_type?: string | null
          notes?: string | null
          pet_count?: number | null
          pet_counts?: Json | null
          pet_types?: string[] | null
          pipeline_reason?: string | null
          pipeline_stage?: string | null
          service_type: string
          skills?: Json | null
          start_time?: string | null
          status?: string
          stay_type?: string | null
          updated_at?: string
          urgency?: string | null
          work_type?: string
        }
        Update: {
          assigned_maid_id?: string | null
          baby_age?: string | null
          budget_max?: number
          budget_min?: number
          client_id?: string
          cook_details?: Json | null
          created_at?: string
          duration_unit?: string | null
          duration_value?: number | null
          end_time?: string | null
          family_members?: number | null
          has_pets?: boolean | null
          hiring_address_area?: string | null
          hiring_address_building?: string | null
          hiring_address_city?: string | null
          hiring_address_country?: string | null
          hiring_address_flat?: string | null
          hiring_address_landmark?: string | null
          hiring_address_pincode?: string | null
          hiring_address_state?: string | null
          hiring_address_type?: string | null
          hiring_timeline?: string | null
          hours_needed?: string
          house_type?: string | null
          id?: string
          lead_heat?: string | null
          location?: string
          need_by_date?: string | null
          needs_worker_type?: string | null
          notes?: string | null
          pet_count?: number | null
          pet_counts?: Json | null
          pet_types?: string[] | null
          pipeline_reason?: string | null
          pipeline_stage?: string | null
          service_type?: string
          skills?: Json | null
          start_time?: string | null
          status?: string
          stay_type?: string | null
          updated_at?: string
          urgency?: string | null
          work_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_requirements_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          address_area: string | null
          address_building: string | null
          address_city: string | null
          address_flat: string | null
          address_landmark: string | null
          address_pincode: string | null
          address_state: string | null
          assigned_to: string | null
          bhk: string | null
          blacklist_notes: string | null
          blacklist_reason: string | null
          blacklisted_at: string | null
          blacklisted_by: string | null
          budget_max: number
          budget_min: number
          client_id: string | null
          client_name: string
          contract_document_url: string | null
          contract_end_date: string | null
          contract_offer_amount: number | null
          contract_start_date: string | null
          created_at: string
          date_of_birth: string | null
          deleted_at: string | null
          email: string | null
          enrolled_status: string | null
          hold_reason: string | null
          hours_needed: string
          id: string
          is_blacklisted: boolean
          last_activity_at: string | null
          lead_score: number | null
          lead_source: string | null
          lead_source_detail: string | null
          lead_type: string | null
          live_in: boolean | null
          location: string
          lost_reason: string | null
          marital_status: string | null
          marriage_anniversary: string | null
          max_replacements: number | null
          num_persons: number | null
          payment_details: string | null
          payment_mode: string | null
          payment_screenshot_url: string | null
          phone: string
          pipeline_stage: string | null
          pref_age_max: number | null
          pref_age_min: number | null
          pref_caste: string | null
          pref_experience: string | null
          pref_experience_years: number | null
          pref_locations: string[] | null
          pref_notes: string | null
          pref_religion: string | null
          primary_service: string | null
          ready_to_pay: boolean | null
          ready_to_pay_status: string | null
          replacements_used: number | null
          score_note: string | null
          services_needed: string[]
          special_dates: Json
          special_requirements: string | null
          status: string
          timing: string | null
          updated_at: string
          work_type: string | null
        }
        Insert: {
          address_area?: string | null
          address_building?: string | null
          address_city?: string | null
          address_flat?: string | null
          address_landmark?: string | null
          address_pincode?: string | null
          address_state?: string | null
          assigned_to?: string | null
          bhk?: string | null
          blacklist_notes?: string | null
          blacklist_reason?: string | null
          blacklisted_at?: string | null
          blacklisted_by?: string | null
          budget_max?: number
          budget_min?: number
          client_id?: string | null
          client_name: string
          contract_document_url?: string | null
          contract_end_date?: string | null
          contract_offer_amount?: number | null
          contract_start_date?: string | null
          created_at?: string
          date_of_birth?: string | null
          deleted_at?: string | null
          email?: string | null
          enrolled_status?: string | null
          hold_reason?: string | null
          hours_needed?: string
          id?: string
          is_blacklisted?: boolean
          last_activity_at?: string | null
          lead_score?: number | null
          lead_source?: string | null
          lead_source_detail?: string | null
          lead_type?: string | null
          live_in?: boolean | null
          location: string
          lost_reason?: string | null
          marital_status?: string | null
          marriage_anniversary?: string | null
          max_replacements?: number | null
          num_persons?: number | null
          payment_details?: string | null
          payment_mode?: string | null
          payment_screenshot_url?: string | null
          phone: string
          pipeline_stage?: string | null
          pref_age_max?: number | null
          pref_age_min?: number | null
          pref_caste?: string | null
          pref_experience?: string | null
          pref_experience_years?: number | null
          pref_locations?: string[] | null
          pref_notes?: string | null
          pref_religion?: string | null
          primary_service?: string | null
          ready_to_pay?: boolean | null
          ready_to_pay_status?: string | null
          replacements_used?: number | null
          score_note?: string | null
          services_needed?: string[]
          special_dates?: Json
          special_requirements?: string | null
          status?: string
          timing?: string | null
          updated_at?: string
          work_type?: string | null
        }
        Update: {
          address_area?: string | null
          address_building?: string | null
          address_city?: string | null
          address_flat?: string | null
          address_landmark?: string | null
          address_pincode?: string | null
          address_state?: string | null
          assigned_to?: string | null
          bhk?: string | null
          blacklist_notes?: string | null
          blacklist_reason?: string | null
          blacklisted_at?: string | null
          blacklisted_by?: string | null
          budget_max?: number
          budget_min?: number
          client_id?: string | null
          client_name?: string
          contract_document_url?: string | null
          contract_end_date?: string | null
          contract_offer_amount?: number | null
          contract_start_date?: string | null
          created_at?: string
          date_of_birth?: string | null
          deleted_at?: string | null
          email?: string | null
          enrolled_status?: string | null
          hold_reason?: string | null
          hours_needed?: string
          id?: string
          is_blacklisted?: boolean
          last_activity_at?: string | null
          lead_score?: number | null
          lead_source?: string | null
          lead_source_detail?: string | null
          lead_type?: string | null
          live_in?: boolean | null
          location?: string
          lost_reason?: string | null
          marital_status?: string | null
          marriage_anniversary?: string | null
          max_replacements?: number | null
          num_persons?: number | null
          payment_details?: string | null
          payment_mode?: string | null
          payment_screenshot_url?: string | null
          phone?: string
          pipeline_stage?: string | null
          pref_age_max?: number | null
          pref_age_min?: number | null
          pref_caste?: string | null
          pref_experience?: string | null
          pref_experience_years?: number | null
          pref_locations?: string[] | null
          pref_notes?: string | null
          pref_religion?: string | null
          primary_service?: string | null
          ready_to_pay?: boolean | null
          ready_to_pay_status?: string | null
          replacements_used?: number | null
          score_note?: string | null
          services_needed?: string[]
          special_dates?: Json
          special_requirements?: string | null
          status?: string
          timing?: string | null
          updated_at?: string
          work_type?: string | null
        }
        Relationships: []
      }
      communities: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          is_locked: boolean
          is_system: boolean
          name: string
          religion_id: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name: string
          religion_id: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name?: string
          religion_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "communities_religion_id_fkey"
            columns: ["religion_id"]
            isOneToOne: false
            referencedRelation: "religions"
            referencedColumns: ["id"]
          },
        ]
      }
      company_settings: {
        Row: {
          bulk_delete_limit: number | null
          company_name: string
          company_phone: string | null
          contact_routing: string
          created_at: string
          cta_call_enabled: boolean
          cta_whatsapp_enabled: boolean
          daily_whatsapp_limit: number | null
          export_enabled: boolean | null
          export_field_config: Json
          export_field_profiles: Json
          gtm_id: string | null
          id: string
          knowledge_base_text: string | null
          logo_url: string | null
          max_employees: number | null
          pdf_html_template: string | null
          pdf_share_roles: string[]
          pixel_meta_id: string | null
          primary_color: string | null
          public_fields: Json | null
          public_share_default_days: number
          public_visibility_allowlist: Json
          sharing_enabled: boolean | null
          updated_at: string
          whatsapp_template: string | null
        }
        Insert: {
          bulk_delete_limit?: number | null
          company_name?: string
          company_phone?: string | null
          contact_routing?: string
          created_at?: string
          cta_call_enabled?: boolean
          cta_whatsapp_enabled?: boolean
          daily_whatsapp_limit?: number | null
          export_enabled?: boolean | null
          export_field_config?: Json
          export_field_profiles?: Json
          gtm_id?: string | null
          id?: string
          knowledge_base_text?: string | null
          logo_url?: string | null
          max_employees?: number | null
          pdf_html_template?: string | null
          pdf_share_roles?: string[]
          pixel_meta_id?: string | null
          primary_color?: string | null
          public_fields?: Json | null
          public_share_default_days?: number
          public_visibility_allowlist?: Json
          sharing_enabled?: boolean | null
          updated_at?: string
          whatsapp_template?: string | null
        }
        Update: {
          bulk_delete_limit?: number | null
          company_name?: string
          company_phone?: string | null
          contact_routing?: string
          created_at?: string
          cta_call_enabled?: boolean
          cta_whatsapp_enabled?: boolean
          daily_whatsapp_limit?: number | null
          export_enabled?: boolean | null
          export_field_config?: Json
          export_field_profiles?: Json
          gtm_id?: string | null
          id?: string
          knowledge_base_text?: string | null
          logo_url?: string | null
          max_employees?: number | null
          pdf_html_template?: string | null
          pdf_share_roles?: string[]
          pixel_meta_id?: string | null
          primary_color?: string | null
          public_fields?: Json | null
          public_share_default_days?: number
          public_visibility_allowlist?: Json
          sharing_enabled?: boolean | null
          updated_at?: string
          whatsapp_template?: string | null
        }
        Relationships: []
      }
      contact_relationships: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          is_locked: boolean
          is_system: boolean
          name: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      contract_payments: {
        Row: {
          amount: number
          contract_id: string
          created_at: string
          id: string
          note: string | null
          payment_mode: string
          screenshot_url: string | null
          transaction_id: string | null
        }
        Insert: {
          amount?: number
          contract_id: string
          created_at?: string
          id?: string
          note?: string | null
          payment_mode?: string
          screenshot_url?: string | null
          transaction_id?: string | null
        }
        Update: {
          amount?: number
          contract_id?: string
          created_at?: string
          id?: string
          note?: string | null
          payment_mode?: string
          screenshot_url?: string | null
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contract_payments_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      contracts: {
        Row: {
          advance_amount: number | null
          advance_reason: string | null
          advance_taken: boolean | null
          cancel_reason: string | null
          cancelled_at: string | null
          client_id: string
          contract_duration_months: number | null
          created_at: string
          custom_duration: string | null
          custom_terms: string | null
          end_date: string | null
          fee_received: boolean | null
          fee_type: string | null
          id: string
          maid_id: string
          notes: string | null
          payment_mode: string | null
          payment_screenshot_url: string | null
          renewal_of: string | null
          replacements_allowed: number | null
          replacements_used: number | null
          requirement_id: string | null
          share_id: string | null
          start_date: string | null
          status: string | null
          template_type: string | null
          total_fee: number | null
          transaction_id: string | null
          trial_completed: boolean | null
          trial_days: number | null
          updated_at: string
        }
        Insert: {
          advance_amount?: number | null
          advance_reason?: string | null
          advance_taken?: boolean | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          client_id: string
          contract_duration_months?: number | null
          created_at?: string
          custom_duration?: string | null
          custom_terms?: string | null
          end_date?: string | null
          fee_received?: boolean | null
          fee_type?: string | null
          id?: string
          maid_id: string
          notes?: string | null
          payment_mode?: string | null
          payment_screenshot_url?: string | null
          renewal_of?: string | null
          replacements_allowed?: number | null
          replacements_used?: number | null
          requirement_id?: string | null
          share_id?: string | null
          start_date?: string | null
          status?: string | null
          template_type?: string | null
          total_fee?: number | null
          transaction_id?: string | null
          trial_completed?: boolean | null
          trial_days?: number | null
          updated_at?: string
        }
        Update: {
          advance_amount?: number | null
          advance_reason?: string | null
          advance_taken?: boolean | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          client_id?: string
          contract_duration_months?: number | null
          created_at?: string
          custom_duration?: string | null
          custom_terms?: string | null
          end_date?: string | null
          fee_received?: boolean | null
          fee_type?: string | null
          id?: string
          maid_id?: string
          notes?: string | null
          payment_mode?: string | null
          payment_screenshot_url?: string | null
          renewal_of?: string | null
          replacements_allowed?: number | null
          replacements_used?: number | null
          requirement_id?: string | null
          share_id?: string | null
          start_date?: string | null
          status?: string | null
          template_type?: string | null
          total_fee?: number | null
          transaction_id?: string | null
          trial_completed?: boolean | null
          trial_days?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_maid_id_fkey"
            columns: ["maid_id"]
            isOneToOne: false
            referencedRelation: "maids"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_renewal_of_fkey"
            columns: ["renewal_of"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "client_requirements"
            referencedColumns: ["id"]
          },
        ]
      }
      countries: {
        Row: {
          created_at: string
          dial_code: string
          id: string
          is_active: boolean
          iso_code: string
          name: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          dial_code: string
          id?: string
          is_active?: boolean
          iso_code: string
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          dial_code?: string
          id?: string
          is_active?: boolean
          iso_code?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      cuisines: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          is_locked: boolean
          is_system: boolean
          name: string
          service_key: string | null
          sort_order: number
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name: string
          service_key?: string | null
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name?: string
          service_key?: string | null
          sort_order?: number
        }
        Relationships: []
      }
      custom_skills: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          is_locked: boolean
          is_system: boolean
          name: string
          parent_id: string | null
          service_type: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name: string
          parent_id?: string | null
          service_type: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name?: string
          parent_id?: string | null
          service_type?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "custom_skills_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "custom_skills"
            referencedColumns: ["id"]
          },
        ]
      }
      dishes: {
        Row: {
          created_at: string
          cuisine_id: string
          id: string
          is_active: boolean
          is_default: boolean
          is_locked: boolean
          is_system: boolean
          name: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          cuisine_id: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          cuisine_id?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "dishes_cuisine_id_fkey"
            columns: ["cuisine_id"]
            isOneToOne: false
            referencedRelation: "cuisines"
            referencedColumns: ["id"]
          },
        ]
      }
      edit_reasons: {
        Row: {
          category: string
          created_at: string
          id: string
          is_active: boolean
          is_system: boolean
          label: string
          requires_note: boolean
          sort_order: number
        }
        Insert: {
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_system?: boolean
          label: string
          requires_note?: boolean
          sort_order?: number
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_system?: boolean
          label?: string
          requires_note?: boolean
          sort_order?: number
        }
        Relationships: []
      }
      export_jobs: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string
          created_by_id: string | null
          entity: string
          error_message: string | null
          file_path: string | null
          file_url: string | null
          id: string
          profile_id: string | null
          profile_name: string | null
          row_count: number
          status: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by?: string
          created_by_id?: string | null
          entity: string
          error_message?: string | null
          file_path?: string | null
          file_url?: string | null
          id?: string
          profile_id?: string | null
          profile_name?: string | null
          row_count?: number
          status?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string
          created_by_id?: string | null
          entity?: string
          error_message?: string | null
          file_path?: string | null
          file_url?: string | null
          id?: string
          profile_id?: string | null
          profile_name?: string | null
          row_count?: number
          status?: string
        }
        Relationships: []
      }
      field_suggestions: {
        Row: {
          corrected_value: string | null
          created_at: string
          created_by: string
          field_name: string
          id: string
          status: string
          value: string
        }
        Insert: {
          corrected_value?: string | null
          created_at?: string
          created_by?: string
          field_name: string
          id?: string
          status?: string
          value: string
        }
        Update: {
          corrected_value?: string | null
          created_at?: string
          created_by?: string
          field_name?: string
          id?: string
          status?: string
          value?: string
        }
        Relationships: []
      }
      genders: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          is_locked: boolean
          is_system: boolean
          name: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      hold_reasons: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          is_locked: boolean
          is_system: boolean
          name: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      import_logs: {
        Row: {
          created_at: string
          created_by: string
          entity: string
          id: string
          notes: string | null
          rows_failed: number
          rows_success: number
          rows_total: number
          rows_updated: number
          suggestions_logged: number
        }
        Insert: {
          created_at?: string
          created_by?: string
          entity: string
          id?: string
          notes?: string | null
          rows_failed?: number
          rows_success?: number
          rows_total?: number
          rows_updated?: number
          suggestions_logged?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          entity?: string
          id?: string
          notes?: string | null
          rows_failed?: number
          rows_success?: number
          rows_total?: number
          rows_updated?: number
          suggestions_logged?: number
        }
        Relationships: []
      }
      knowledge_base: {
        Row: {
          category: string
          content: string
          created_at: string
          id: string
          title: string
          updated_at: string
        }
        Insert: {
          category?: string
          content: string
          created_at?: string
          id?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          content?: string
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      lead_sources: {
        Row: {
          category: string
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          is_locked: boolean
          is_system: boolean
          name: string
          sort_order: number
        }
        Insert: {
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      lost_reasons: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          is_locked: boolean
          is_system: boolean
          name: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      maid_availability_history: {
        Row: {
          available_from_snapshot: string | null
          changed_at: string
          changed_by: string
          from_state: string | null
          id: string
          maid_id: string
          next_followup_date_snapshot: string | null
          note: string | null
          reason_id: string | null
          reason_label: string | null
          source: string
          to_state: string
        }
        Insert: {
          available_from_snapshot?: string | null
          changed_at?: string
          changed_by?: string
          from_state?: string | null
          id?: string
          maid_id: string
          next_followup_date_snapshot?: string | null
          note?: string | null
          reason_id?: string | null
          reason_label?: string | null
          source?: string
          to_state: string
        }
        Update: {
          available_from_snapshot?: string | null
          changed_at?: string
          changed_by?: string
          from_state?: string | null
          id?: string
          maid_id?: string
          next_followup_date_snapshot?: string | null
          note?: string | null
          reason_id?: string | null
          reason_label?: string | null
          source?: string
          to_state?: string
        }
        Relationships: []
      }
      maid_contacts: {
        Row: {
          created_at: string
          created_by: string
          id: string
          is_primary_backup: boolean
          is_whatsapp: boolean
          maid_id: string
          name: string | null
          notes: string | null
          phone: string
          relationship: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          is_primary_backup?: boolean
          is_whatsapp?: boolean
          maid_id: string
          name?: string | null
          notes?: string | null
          phone: string
          relationship: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          is_primary_backup?: boolean
          is_whatsapp?: boolean
          maid_id?: string
          name?: string | null
          notes?: string | null
          phone?: string
          relationship?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      maid_profile_shares: {
        Row: {
          client_id: string | null
          contact_routing_snapshot: Json
          created_at: string
          cta_snapshot: Json
          expires_at: string
          id: string
          last_viewed_at: string | null
          maid_id: string
          pdf_enabled: boolean
          revoked_at: string | null
          shared_by_name: string
          shared_by_user_id: string | null
          slug: string
          status: string
          token: string
          tracking_snapshot: Json
          views_count: number
          visibility_snapshot: Json
          whatsapp_template_snapshot: string | null
        }
        Insert: {
          client_id?: string | null
          contact_routing_snapshot?: Json
          created_at?: string
          cta_snapshot?: Json
          expires_at?: string
          id?: string
          last_viewed_at?: string | null
          maid_id: string
          pdf_enabled?: boolean
          revoked_at?: string | null
          shared_by_name?: string
          shared_by_user_id?: string | null
          slug?: string
          status?: string
          token: string
          tracking_snapshot?: Json
          views_count?: number
          visibility_snapshot?: Json
          whatsapp_template_snapshot?: string | null
        }
        Update: {
          client_id?: string | null
          contact_routing_snapshot?: Json
          created_at?: string
          cta_snapshot?: Json
          expires_at?: string
          id?: string
          last_viewed_at?: string | null
          maid_id?: string
          pdf_enabled?: boolean
          revoked_at?: string | null
          shared_by_name?: string
          shared_by_user_id?: string | null
          slug?: string
          status?: string
          token?: string
          tracking_snapshot?: Json
          views_count?: number
          visibility_snapshot?: Json
          whatsapp_template_snapshot?: string | null
        }
        Relationships: []
      }
      maids: {
        Row: {
          aadhaar_number: string | null
          acceptable_work_hours: string[]
          acceptable_work_types: string[]
          acquisition_cost: number | null
          address_area: string | null
          address_building: string | null
          address_city: string | null
          address_flat: string | null
          address_landmark: string | null
          address_pincode: string | null
          address_state: string | null
          age: number | null
          agency_name: string | null
          already_working: boolean | null
          alt_phone: string | null
          availability_note: string | null
          availability_reason_id: string | null
          availability_state: string
          availability_updated_at: string | null
          availability_updated_by: string | null
          available_from: string | null
          available_now: boolean | null
          blacklist_notes: string | null
          blacklist_reason: string | null
          blacklisted_at: string | null
          blacklisted_by: string | null
          both_live_in: boolean | null
          caller_notes: string | null
          community: string | null
          cook_details: Json | null
          created_at: string
          current_address: string
          current_salary: number | null
          date_of_birth: string | null
          deleted_at: string | null
          divorce_notes: string | null
          documents: Json
          email: string | null
          end_time: string | null
          experience_years: number | null
          gender: string
          id: string
          is_blacklisted: boolean
          joining_urgency: string | null
          languages: string[]
          lead_source: string
          lead_source_detail: string | null
          maid_id: string | null
          marital_status: string | null
          marriage_anniversary: string | null
          name: string
          native_place: string | null
          next_followup_date: string | null
          partner_aadhaar_number: string | null
          partner_age: number | null
          partner_documents: Json | null
          partner_driving_license: boolean | null
          partner_experience_years: number | null
          partner_gender: string | null
          partner_languages: string[] | null
          partner_name: string | null
          partner_phone: string | null
          partner_skills: string[] | null
          partner_skills_detailed: Json | null
          pet_friendly: boolean | null
          pet_types_handled: string[] | null
          phone: string
          photo_url: string | null
          primary_service: string | null
          referral_entity_id: string | null
          referral_source_type: string | null
          referred_by_name: string | null
          referred_by_phone: string | null
          religion: string | null
          salary_expectation: number | null
          salary_max: number | null
          salary_min: number | null
          salary_negotiable: boolean | null
          services: string[]
          skills: Json
          start_time: string | null
          status: string
          times_hired: number
          times_shared: number
          times_shortlisted: number
          updated_at: string
          work_area: string
          work_hours: string
          work_type: string
          worker_type: string | null
        }
        Insert: {
          aadhaar_number?: string | null
          acceptable_work_hours?: string[]
          acceptable_work_types?: string[]
          acquisition_cost?: number | null
          address_area?: string | null
          address_building?: string | null
          address_city?: string | null
          address_flat?: string | null
          address_landmark?: string | null
          address_pincode?: string | null
          address_state?: string | null
          age?: number | null
          agency_name?: string | null
          already_working?: boolean | null
          alt_phone?: string | null
          availability_note?: string | null
          availability_reason_id?: string | null
          availability_state?: string
          availability_updated_at?: string | null
          availability_updated_by?: string | null
          available_from?: string | null
          available_now?: boolean | null
          blacklist_notes?: string | null
          blacklist_reason?: string | null
          blacklisted_at?: string | null
          blacklisted_by?: string | null
          both_live_in?: boolean | null
          caller_notes?: string | null
          community?: string | null
          cook_details?: Json | null
          created_at?: string
          current_address: string
          current_salary?: number | null
          date_of_birth?: string | null
          deleted_at?: string | null
          divorce_notes?: string | null
          documents?: Json
          email?: string | null
          end_time?: string | null
          experience_years?: number | null
          gender?: string
          id?: string
          is_blacklisted?: boolean
          joining_urgency?: string | null
          languages?: string[]
          lead_source?: string
          lead_source_detail?: string | null
          maid_id?: string | null
          marital_status?: string | null
          marriage_anniversary?: string | null
          name: string
          native_place?: string | null
          next_followup_date?: string | null
          partner_aadhaar_number?: string | null
          partner_age?: number | null
          partner_documents?: Json | null
          partner_driving_license?: boolean | null
          partner_experience_years?: number | null
          partner_gender?: string | null
          partner_languages?: string[] | null
          partner_name?: string | null
          partner_phone?: string | null
          partner_skills?: string[] | null
          partner_skills_detailed?: Json | null
          pet_friendly?: boolean | null
          pet_types_handled?: string[] | null
          phone: string
          photo_url?: string | null
          primary_service?: string | null
          referral_entity_id?: string | null
          referral_source_type?: string | null
          referred_by_name?: string | null
          referred_by_phone?: string | null
          religion?: string | null
          salary_expectation?: number | null
          salary_max?: number | null
          salary_min?: number | null
          salary_negotiable?: boolean | null
          services?: string[]
          skills?: Json
          start_time?: string | null
          status?: string
          times_hired?: number
          times_shared?: number
          times_shortlisted?: number
          updated_at?: string
          work_area: string
          work_hours?: string
          work_type?: string
          worker_type?: string | null
        }
        Update: {
          aadhaar_number?: string | null
          acceptable_work_hours?: string[]
          acceptable_work_types?: string[]
          acquisition_cost?: number | null
          address_area?: string | null
          address_building?: string | null
          address_city?: string | null
          address_flat?: string | null
          address_landmark?: string | null
          address_pincode?: string | null
          address_state?: string | null
          age?: number | null
          agency_name?: string | null
          already_working?: boolean | null
          alt_phone?: string | null
          availability_note?: string | null
          availability_reason_id?: string | null
          availability_state?: string
          availability_updated_at?: string | null
          availability_updated_by?: string | null
          available_from?: string | null
          available_now?: boolean | null
          blacklist_notes?: string | null
          blacklist_reason?: string | null
          blacklisted_at?: string | null
          blacklisted_by?: string | null
          both_live_in?: boolean | null
          caller_notes?: string | null
          community?: string | null
          cook_details?: Json | null
          created_at?: string
          current_address?: string
          current_salary?: number | null
          date_of_birth?: string | null
          deleted_at?: string | null
          divorce_notes?: string | null
          documents?: Json
          email?: string | null
          end_time?: string | null
          experience_years?: number | null
          gender?: string
          id?: string
          is_blacklisted?: boolean
          joining_urgency?: string | null
          languages?: string[]
          lead_source?: string
          lead_source_detail?: string | null
          maid_id?: string | null
          marital_status?: string | null
          marriage_anniversary?: string | null
          name?: string
          native_place?: string | null
          next_followup_date?: string | null
          partner_aadhaar_number?: string | null
          partner_age?: number | null
          partner_documents?: Json | null
          partner_driving_license?: boolean | null
          partner_experience_years?: number | null
          partner_gender?: string | null
          partner_languages?: string[] | null
          partner_name?: string | null
          partner_phone?: string | null
          partner_skills?: string[] | null
          partner_skills_detailed?: Json | null
          pet_friendly?: boolean | null
          pet_types_handled?: string[] | null
          phone?: string
          photo_url?: string | null
          primary_service?: string | null
          referral_entity_id?: string | null
          referral_source_type?: string | null
          referred_by_name?: string | null
          referred_by_phone?: string | null
          religion?: string | null
          salary_expectation?: number | null
          salary_max?: number | null
          salary_min?: number | null
          salary_negotiable?: boolean | null
          services?: string[]
          skills?: Json
          start_time?: string | null
          status?: string
          times_hired?: number
          times_shared?: number
          times_shortlisted?: number
          updated_at?: string
          work_area?: string
          work_hours?: string
          work_type?: string
          worker_type?: string | null
        }
        Relationships: []
      }
      manual_tasks: {
        Row: {
          assigned_to_user_id: string | null
          client_id: string | null
          completed_at: string | null
          created_at: string
          due_date: string | null
          entity_id: string | null
          entity_type: string
          id: string
          is_overdue: boolean | null
          notes: string | null
          priority: string
          reminder_at: string | null
          reminder_category: string
          reminder_option: string | null
          reminder_sent: boolean
          reminder_triggered_at: string | null
          status: string
          task_type: string
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to_user_id?: string | null
          client_id?: string | null
          completed_at?: string | null
          created_at?: string
          due_date?: string | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          is_overdue?: boolean | null
          notes?: string | null
          priority?: string
          reminder_at?: string | null
          reminder_category?: string
          reminder_option?: string | null
          reminder_sent?: boolean
          reminder_triggered_at?: string | null
          status?: string
          task_type?: string
          title?: string
          updated_at?: string
        }
        Update: {
          assigned_to_user_id?: string | null
          client_id?: string | null
          completed_at?: string | null
          created_at?: string
          due_date?: string | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          is_overdue?: boolean | null
          notes?: string | null
          priority?: string
          reminder_at?: string | null
          reminder_category?: string
          reminder_option?: string | null
          reminder_sent?: boolean
          reminder_triggered_at?: string | null
          status?: string
          task_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      message_logs: {
        Row: {
          campaign_id: string | null
          created_at: string
          id: string
          message_body: string
          recipient_name: string
          recipient_phone: string
          sender: string
          status: string
          template_id: string | null
        }
        Insert: {
          campaign_id?: string | null
          created_at?: string
          id?: string
          message_body: string
          recipient_name: string
          recipient_phone: string
          sender?: string
          status?: string
          template_id?: string | null
        }
        Update: {
          campaign_id?: string | null
          created_at?: string
          id?: string
          message_body?: string
          recipient_name?: string
          recipient_phone?: string
          sender?: string
          status?: string
          template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "message_logs_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      pipeline_stages: {
        Row: {
          category: string
          created_at: string
          id: string
          is_default: boolean
          is_locked: boolean
          is_system: boolean
          name: string
          sort_order: number
        }
        Insert: {
          category?: string
          created_at?: string
          id?: string
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      profile_fields: {
        Row: {
          created_at: string
          display_type: string
          entity_type: string
          field_key: string
          id: string
          is_active: boolean
          is_visible_client: boolean
          is_visible_internal: boolean
          label: string
          order_index: number
          section_key: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_type?: string
          entity_type: string
          field_key: string
          id?: string
          is_active?: boolean
          is_visible_client?: boolean
          is_visible_internal?: boolean
          label: string
          order_index?: number
          section_key: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_type?: string
          entity_type?: string
          field_key?: string
          id?: string
          is_active?: boolean
          is_visible_client?: boolean
          is_visible_internal?: boolean
          label?: string
          order_index?: number
          section_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      profile_sections: {
        Row: {
          created_at: string
          entity_type: string
          id: string
          is_active: boolean
          is_visible_client: boolean
          is_visible_internal: boolean
          label: string
          order_index: number
          section_key: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          entity_type: string
          id?: string
          is_active?: boolean
          is_visible_client?: boolean
          is_visible_internal?: boolean
          label: string
          order_index?: number
          section_key: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          entity_type?: string
          id?: string
          is_active?: boolean
          is_visible_client?: boolean
          is_visible_internal?: boolean
          label?: string
          order_index?: number
          section_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      profile_shares: {
        Row: {
          client_id: string
          created_at: string | null
          hired_as: string | null
          id: string
          maid_id: string
          notes: string | null
          rejection_reason: string | null
          shared_by: string | null
          status: string | null
          status_history: Json | null
          status_reason: string | null
          trial_days: number | null
          trial_end_date: string | null
          trial_notes: string | null
          trial_scheduled: boolean | null
          trial_start_date: string | null
          trial_status: string | null
          updated_at: string | null
        }
        Insert: {
          client_id: string
          created_at?: string | null
          hired_as?: string | null
          id?: string
          maid_id: string
          notes?: string | null
          rejection_reason?: string | null
          shared_by?: string | null
          status?: string | null
          status_history?: Json | null
          status_reason?: string | null
          trial_days?: number | null
          trial_end_date?: string | null
          trial_notes?: string | null
          trial_scheduled?: boolean | null
          trial_start_date?: string | null
          trial_status?: string | null
          updated_at?: string | null
        }
        Update: {
          client_id?: string
          created_at?: string | null
          hired_as?: string | null
          id?: string
          maid_id?: string
          notes?: string | null
          rejection_reason?: string | null
          shared_by?: string | null
          status?: string | null
          status_history?: Json | null
          status_reason?: string | null
          trial_days?: number | null
          trial_end_date?: string | null
          trial_notes?: string | null
          trial_scheduled?: boolean | null
          trial_start_date?: string | null
          trial_status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profile_shares_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_shares_maid_id_fkey"
            columns: ["maid_id"]
            isOneToOne: false
            referencedRelation: "maids"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          role: string
          status: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          phone?: string | null
          role?: string
          status?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          role?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      public_share_views: {
        Row: {
          id: string
          ip_hash: string | null
          referrer: string | null
          share_id: string
          user_agent: string | null
          viewed_at: string
        }
        Insert: {
          id?: string
          ip_hash?: string | null
          referrer?: string | null
          share_id: string
          user_agent?: string | null
          viewed_at?: string
        }
        Update: {
          id?: string
          ip_hash?: string | null
          referrer?: string | null
          share_id?: string
          user_agent?: string | null
          viewed_at?: string
        }
        Relationships: []
      }
      qa_issues: {
        Row: {
          created_at: string
          id: string
          module: string
          notes: string | null
          reporter: string
          repro_steps: string | null
          severity: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          module: string
          notes?: string | null
          reporter?: string
          repro_steps?: string | null
          severity?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          module?: string
          notes?: string | null
          reporter?: string
          repro_steps?: string | null
          severity?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      reason_catalog: {
        Row: {
          category: string
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          is_locked: boolean
          is_system: boolean
          name: string
          sort_order: number
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      religions: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          is_locked: boolean
          is_system: boolean
          name: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      reminder_logs: {
        Row: {
          channel: string
          client_id: string | null
          error: string | null
          id: string
          payload: Json
          status: string
          task_id: string
          triggered_at: string
        }
        Insert: {
          channel?: string
          client_id?: string | null
          error?: string | null
          id?: string
          payload?: Json
          status?: string
          task_id: string
          triggered_at?: string
        }
        Update: {
          channel?: string
          client_id?: string | null
          error?: string | null
          id?: string
          payload?: Json
          status?: string
          task_id?: string
          triggered_at?: string
        }
        Relationships: []
      }
      replacement_requests: {
        Row: {
          client_id: string
          contract_id: string | null
          created_at: string
          current_maid_id: string | null
          id: string
          new_maid_id: string | null
          notes: string | null
          priority: string
          reason: string
          requirement_id: string | null
          status: string
          timeline: Json
          updated_at: string
        }
        Insert: {
          client_id: string
          contract_id?: string | null
          created_at?: string
          current_maid_id?: string | null
          id?: string
          new_maid_id?: string | null
          notes?: string | null
          priority?: string
          reason?: string
          requirement_id?: string | null
          status?: string
          timeline?: Json
          updated_at?: string
        }
        Update: {
          client_id?: string
          contract_id?: string | null
          created_at?: string
          current_maid_id?: string | null
          id?: string
          new_maid_id?: string | null
          notes?: string | null
          priority?: string
          reason?: string
          requirement_id?: string | null
          status?: string
          timeline?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "replacement_requests_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "replacement_requests_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "replacement_requests_current_maid_id_fkey"
            columns: ["current_maid_id"]
            isOneToOne: false
            referencedRelation: "maids"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "replacement_requests_new_maid_id_fkey"
            columns: ["new_maid_id"]
            isOneToOne: false
            referencedRelation: "maids"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "replacement_requests_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "client_requirements"
            referencedColumns: ["id"]
          },
        ]
      }
      revenue_entries: {
        Row: {
          amount: number
          created_at: string
          created_by: string
          entity_id: string
          entity_type: string
          id: string
          notes: string | null
          payment_date: string
          payment_type: string
          requirement_id: string | null
        }
        Insert: {
          amount?: number
          created_at?: string
          created_by?: string
          entity_id: string
          entity_type: string
          id?: string
          notes?: string | null
          payment_date?: string
          payment_type?: string
          requirement_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string
          entity_id?: string
          entity_type?: string
          id?: string
          notes?: string | null
          payment_date?: string
          payment_type?: string
          requirement_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "revenue_entries_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "client_requirements"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          allowed_profile_ids: Json
          can_export: boolean
          can_import: boolean
          created_at: string
          id: string
          role: string
          updated_at: string
        }
        Insert: {
          allowed_profile_ids?: Json
          can_export?: boolean
          can_import?: boolean
          created_at?: string
          id?: string
          role: string
          updated_at?: string
        }
        Update: {
          allowed_profile_ids?: Json
          can_export?: boolean
          can_import?: boolean
          created_at?: string
          id?: string
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
      salary_presets: {
        Row: {
          amount: number
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          is_locked: boolean
          is_system: boolean
          sort_order: number
          work_type: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          sort_order?: number
          work_type: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          sort_order?: number
          work_type?: string
        }
        Relationships: []
      }
      service_categories: {
        Row: {
          created_at: string
          icon: string
          id: string
          is_active: boolean
          is_default: boolean
          is_locked: boolean
          is_system: boolean
          key: string
          label: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          icon?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          key: string
          label: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          icon?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          key?: string
          label?: string
          sort_order?: number
        }
        Relationships: []
      }
      states: {
        Row: {
          code: string | null
          country_id: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          sort_order: number
        }
        Insert: {
          code?: string | null
          country_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          code?: string | null
          country_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "states_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
        ]
      }
      suggested_matches: {
        Row: {
          breakdown: Json
          created_at: string
          id: string
          maid_id: string
          requirement_id: string
          score: number
          status: string
        }
        Insert: {
          breakdown?: Json
          created_at?: string
          id?: string
          maid_id: string
          requirement_id: string
          score?: number
          status?: string
        }
        Update: {
          breakdown?: Json
          created_at?: string
          id?: string
          maid_id?: string
          requirement_id?: string
          score?: number
          status?: string
        }
        Relationships: []
      }
      whatsapp_templates: {
        Row: {
          body: string
          category: string
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          body: string
          category?: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      work_types: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          is_locked: boolean
          is_system: boolean
          key: string
          name: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          key: string
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_locked?: boolean
          is_system?: boolean
          key?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      increment_maid_shared: { Args: { _maid_id: string }; Returns: undefined }
      increment_share_view: { Args: { _share_id: string }; Returns: undefined }
      is_active_staff: { Args: { _user_id: string }; Returns: boolean }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_manager_or_admin: { Args: { _user_id: string }; Returns: boolean }
      sweep_expired_shares: { Args: never; Returns: number }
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
