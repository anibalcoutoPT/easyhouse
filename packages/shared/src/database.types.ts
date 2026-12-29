
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "account_documents": {
                  Row: {
                    "doc_type": string,"file_name": string,"id": string,"request_id": string,"storage_path": string,"uploaded_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "doc_type": string,"file_name": string,"id"?: string,"request_id": string,"storage_path": string,"uploaded_at"?: string,"user_id": string
                  }
                  Update: {
                    "doc_type"?: string,"file_name"?: string,"id"?: string,"request_id"?: string,"storage_path"?: string,"uploaded_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "account_documents_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "account_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "account_documents_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"account_requests": {
                  Row: {
                    "admin_message": string | null,"area": string,"checklist": (string)[],"created_at": string,"data": NonNullable<Json>,"decided_at": string | null,"decided_by": string | null,"granted_role": string | null,"id": string,"reject_reason": string | null,"reject_reason_key": string | null,"requested_role": string,"requested_type": string,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_message"?: string | null,"area": string,"checklist"?: (string)[],"created_at"?: string,"data"?: NonNullable<Json>,"decided_at"?: string | null,"decided_by"?: string | null,"granted_role"?: string | null,"id"?: string,"reject_reason"?: string | null,"reject_reason_key"?: string | null,"requested_role": string,"requested_type": string,"status"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "admin_message"?: string | null,"area"?: string,"checklist"?: (string)[],"created_at"?: string,"data"?: NonNullable<Json>,"decided_at"?: string | null,"decided_by"?: string | null,"granted_role"?: string | null,"id"?: string,"reject_reason"?: string | null,"reject_reason_key"?: string | null,"requested_role"?: string,"requested_type"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "account_requests_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "account_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"appointments": {
                  Row: {
                    "created_at": string,"family_id": string,"id": string,"mediator_id": string | null,"starts_at": string,"subject": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"family_id": string,"id"?: string,"mediator_id"?: string | null,"starts_at": string,"subject": string
                  }
                  Update: {
                    "created_at"?: string,"family_id"?: string,"id"?: string,"mediator_id"?: string | null,"starts_at"?: string,"subject"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "appointments_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_mediator_id_fkey"
      columns: ["mediator_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"area_access_requests": {
                  Row: {
                    "area": string,"created_at": string,"decided_at": string | null,"decided_by": string | null,"id": string,"reason": string,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area": string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"reason"?: string,"status"?: string,"user_id": string
                  }
                  Update: {
                    "area"?: string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"reason"?: string,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "area_access_requests_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "area_access_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"after": Json | null,"before": Json | null,"created_at": string,"entity": string,"entity_id": string | null,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"entity": string,"entity_id"?: string | null,"id"?: string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"entity"?: string,"entity_id"?: string | null,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"availability_slots": {
                  Row: {
                    "created_at": string,"id": string,"is_booked": boolean,"professional_id": string,"starts_at": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_booked"?: boolean,"professional_id": string,"starts_at": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_booked"?: boolean,"professional_id"?: string,"starts_at"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "availability_slots_professional_id_fkey"
      columns: ["professional_id"]
isOneToOne: false
      referencedRelation: "professionals"
      referencedColumns: ["id"]
    }
                  ]
                },"bookings": {
                  Row: {
                    "callout_cents": number,"cancelled_by": string | null,"client_id": string,"client_name": string,"commission_cents": number | null,"created_at": string,"description": string,"guarantee_until": string | null,"id": string,"kind": string,"paid_at": string | null,"payment_intent_id": string | null,"payment_mode": string | null,"payout_cents": number | null,"photos": (string)[],"price_cents": number,"professional_id": string,"proposal_id": string | null,"schedule_note": string | null,"service_fee_cents": number,"service_key": string | null,"slot_id": string | null,"slot_starts_at": string | null,"status": string,"status_changed_at": string,"title": string | null,"updated_at": string,"urgency_key": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "callout_cents"?: number,"cancelled_by"?: string | null,"client_id": string,"client_name"?: string,"commission_cents"?: number | null,"created_at"?: string,"description"?: string,"guarantee_until"?: string | null,"id"?: string,"kind": string,"paid_at"?: string | null,"payment_intent_id"?: string | null,"payment_mode"?: string | null,"payout_cents"?: number | null,"photos"?: (string)[],"price_cents": number,"professional_id": string,"proposal_id"?: string | null,"schedule_note"?: string | null,"service_fee_cents"?: number,"service_key"?: string | null,"slot_id"?: string | null,"slot_starts_at"?: string | null,"status"?: string,"status_changed_at"?: string,"title"?: string | null,"updated_at"?: string,"urgency_key"?: string | null
                  }
                  Update: {
                    "callout_cents"?: number,"cancelled_by"?: string | null,"client_id"?: string,"client_name"?: string,"commission_cents"?: number | null,"created_at"?: string,"description"?: string,"guarantee_until"?: string | null,"id"?: string,"kind"?: string,"paid_at"?: string | null,"payment_intent_id"?: string | null,"payment_mode"?: string | null,"payout_cents"?: number | null,"photos"?: (string)[],"price_cents"?: number,"professional_id"?: string,"proposal_id"?: string | null,"schedule_note"?: string | null,"service_fee_cents"?: number,"service_key"?: string | null,"slot_id"?: string | null,"slot_starts_at"?: string | null,"status"?: string,"status_changed_at"?: string,"title"?: string | null,"updated_at"?: string,"urgency_key"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "bookings_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_professional_id_fkey"
      columns: ["professional_id"]
isOneToOne: false
      referencedRelation: "professionals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_proposal_id_fkey"
      columns: ["proposal_id"]
isOneToOne: false
      referencedRelation: "service_proposals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_service_key_fkey"
      columns: ["service_key"]
isOneToOne: false
      referencedRelation: "service_catalog"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "bookings_slot_id_fkey"
      columns: ["slot_id"]
isOneToOne: false
      referencedRelation: "availability_slots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_urgency_key_fkey"
      columns: ["urgency_key"]
isOneToOne: false
      referencedRelation: "urgency_types"
      referencedColumns: ["key"]
    }
                  ]
                },"build_solutions": {
                  Row: {
                    "active": boolean,"energy_class": string,"key": string,"kwh_m2_year": number,"months": number,"price_m2_cents": number,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"energy_class": string,"key": string,"kwh_m2_year": number,"months": number,"price_m2_cents": number,"sort"?: number
                  }
                  Update: {
                    "active"?: boolean,"energy_class"?: string,"key"?: string,"kwh_m2_year"?: number,"months"?: number,"price_m2_cents"?: number,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"builder_documents": {
                  Row: {
                    "builder_id": string,"classes": string | null,"created_at": string,"file_key": string | null,"id": string,"number": string | null,"type": string,"updated_at": string,"valid_until": string | null,"verification_status": string,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "builder_id": string,"classes"?: string | null,"created_at"?: string,"file_key"?: string | null,"id"?: string,"number"?: string | null,"type": string,"updated_at"?: string,"valid_until"?: string | null,"verification_status"?: string,"verified_by"?: string | null
                  }
                  Update: {
                    "builder_id"?: string,"classes"?: string | null,"created_at"?: string,"file_key"?: string | null,"id"?: string,"number"?: string | null,"type"?: string,"updated_at"?: string,"valid_until"?: string | null,"verification_status"?: string,"verified_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "builder_documents_builder_id_fkey"
      columns: ["builder_id"]
isOneToOne: false
      referencedRelation: "builders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "builder_documents_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"builder_members": {
                  Row: {
                    "builder_id": string,"created_at": string,"id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "builder_id": string,"created_at"?: string,"id"?: string,"user_id": string
                  }
                  Update: {
                    "builder_id"?: string,"created_at"?: string,"id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "builder_members_builder_id_fkey"
      columns: ["builder_id"]
isOneToOne: false
      referencedRelation: "builders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "builder_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"builder_reviews": {
                  Row: {
                    "author_id": string | null,"author_label": string | null,"body": string | null,"builder_id": string,"created_at": string,"family_id": string | null,"id": string,"quote_request_id": string | null,"reply": string | null,"scores": NonNullable<Json>,"stars": number | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"author_label"?: string | null,"body"?: string | null,"builder_id": string,"created_at"?: string,"family_id"?: string | null,"id"?: string,"quote_request_id"?: string | null,"reply"?: string | null,"scores"?: NonNullable<Json>,"stars"?: never,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string | null,"author_label"?: string | null,"body"?: string | null,"builder_id"?: string,"created_at"?: string,"family_id"?: string | null,"id"?: string,"quote_request_id"?: string | null,"reply"?: string | null,"scores"?: NonNullable<Json>,"stars"?: never,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "builder_reviews_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "builder_reviews_builder_id_fkey"
      columns: ["builder_id"]
isOneToOne: false
      referencedRelation: "builders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "builder_reviews_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "builder_reviews_quote_request_id_fkey"
      columns: ["quote_request_id"]
isOneToOne: true
      referencedRelation: "quote_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"builder_subscriptions": {
                  Row: {
                    "builder_id": string,"created_at": string,"current_period_end": string | null,"ends_at": string | null,"id": string,"plan": string,"simulated": boolean,"status": string,"stripe_customer_id": string | null,"stripe_subscription_id": string | null,"trial_ends_at": string | null,"trial_used": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "builder_id": string,"created_at"?: string,"current_period_end"?: string | null,"ends_at"?: string | null,"id"?: string,"plan"?: string,"simulated"?: boolean,"status"?: string,"stripe_customer_id"?: string | null,"stripe_subscription_id"?: string | null,"trial_ends_at"?: string | null,"trial_used"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "builder_id"?: string,"created_at"?: string,"current_period_end"?: string | null,"ends_at"?: string | null,"id"?: string,"plan"?: string,"simulated"?: boolean,"status"?: string,"stripe_customer_id"?: string | null,"stripe_subscription_id"?: string | null,"trial_ends_at"?: string | null,"trial_used"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "builder_subscriptions_builder_id_fkey"
      columns: ["builder_id"]
isOneToOne: true
      referencedRelation: "builders"
      referencedColumns: ["id"]
    }
                  ]
                },"builders": {
                  Row: {
                    "availability_updated_at": string,"code": string | null,"created_at": string,"district": string,"hourly_rate_cents": number,"id": string,"is_certified_guaranteed": boolean,"is_eco": boolean,"municipality": string,"next_start_date": string | null,"nif": string | null,"ongoing_works": number,"price_max_m2_cents": number,"price_min_m2_cents": number,"profile_views": number,"rating": number,"rejection_reason": string | null,"reliability_score": number,"response_rate_pct": number,"reviews_count": number,"solutions": (string)[],"status": string,"team_code": string | null,"team_size": number,"trading_name": string,"updated_at": string,"verification_checks": (string)[],"verification_requested_at": string,"verified_at": string | null,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "availability_updated_at"?: string,"code"?: string | null,"created_at"?: string,"district": string,"hourly_rate_cents"?: number,"id"?: string,"is_certified_guaranteed"?: boolean,"is_eco"?: boolean,"municipality": string,"next_start_date"?: string | null,"nif"?: string | null,"ongoing_works"?: number,"price_max_m2_cents": number,"price_min_m2_cents": number,"profile_views"?: number,"rating"?: number,"rejection_reason"?: string | null,"reliability_score"?: number,"response_rate_pct"?: number,"reviews_count"?: number,"solutions"?: (string)[],"status"?: string,"team_code"?: string | null,"team_size"?: number,"trading_name": string,"updated_at"?: string,"verification_checks"?: (string)[],"verification_requested_at"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Update: {
                    "availability_updated_at"?: string,"code"?: string | null,"created_at"?: string,"district"?: string,"hourly_rate_cents"?: number,"id"?: string,"is_certified_guaranteed"?: boolean,"is_eco"?: boolean,"municipality"?: string,"next_start_date"?: string | null,"nif"?: string | null,"ongoing_works"?: number,"price_max_m2_cents"?: number,"price_min_m2_cents"?: number,"profile_views"?: number,"rating"?: number,"rejection_reason"?: string | null,"reliability_score"?: number,"response_rate_pct"?: number,"reviews_count"?: number,"solutions"?: (string)[],"status"?: string,"team_code"?: string | null,"team_size"?: number,"trading_name"?: string,"updated_at"?: string,"verification_checks"?: (string)[],"verification_requested_at"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "builders_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"business_profiles": {
                  Row: {
                    "created_at": string,"email": string | null,"expires_at": string | null,"expiry_warned_at": string | null,"hq_concelho_id": string | null,"id": string,"impic_kind": string | null,"impic_number": string | null,"insurance_insurer": string | null,"insurance_policy_file": string | null,"insurance_valid_until": string | null,"kind": string,"legal_name": string,"nif": string,"phone": string | null,"updated_at": string,"user_id": string,"verification_notes": string | null,"verification_status": string,"verified_at": string | null,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"expires_at"?: string | null,"expiry_warned_at"?: string | null,"hq_concelho_id"?: string | null,"id"?: string,"impic_kind"?: string | null,"impic_number"?: string | null,"insurance_insurer"?: string | null,"insurance_policy_file"?: string | null,"insurance_valid_until"?: string | null,"kind": string,"legal_name": string,"nif": string,"phone"?: string | null,"updated_at"?: string,"user_id": string,"verification_notes"?: string | null,"verification_status"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"expires_at"?: string | null,"expiry_warned_at"?: string | null,"hq_concelho_id"?: string | null,"id"?: string,"impic_kind"?: string | null,"impic_number"?: string | null,"insurance_insurer"?: string | null,"insurance_policy_file"?: string | null,"insurance_valid_until"?: string | null,"kind"?: string,"legal_name"?: string,"nif"?: string,"phone"?: string | null,"updated_at"?: string,"user_id"?: string,"verification_notes"?: string | null,"verification_status"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "business_profiles_hq_concelho_id_fkey"
      columns: ["hq_concelho_id"]
isOneToOne: false
      referencedRelation: "municipalities"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "business_profiles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "business_profiles_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"catalog_items": {
                  Row: {
                    "active": boolean,"created_at": string,"extra": NonNullable<Json>,"id": string,"key": string,"labels": NonNullable<Json>,"list_key": string,"parent_id": string | null,"sort_order": number,"synonyms": (string)[],"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"extra"?: NonNullable<Json>,"id"?: string,"key": string,"labels": NonNullable<Json>,"list_key": string,"parent_id"?: string | null,"sort_order"?: number,"synonyms"?: (string)[],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"extra"?: NonNullable<Json>,"id"?: string,"key"?: string,"labels"?: NonNullable<Json>,"list_key"?: string,"parent_id"?: string | null,"sort_order"?: number,"synonyms"?: (string)[],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "catalog_items_list_key_fkey"
      columns: ["list_key"]
isOneToOne: false
      referencedRelation: "catalog_lists"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "catalog_items_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "catalog_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "catalog_items_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"catalog_lists": {
                  Row: {
                    "allow_suggestions": boolean,"allow_synonyms": boolean,"area": string,"created_at": string,"description_pt": string,"extra_fields": NonNullable<Json>,"key": string,"kind": string,"name_pt": string,"owner_role": string,"parent_list_key": string | null,"sort_order": number,"sum_rule": Json | null,"updated_at": string,"used_by": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "allow_suggestions"?: boolean,"allow_synonyms"?: boolean,"area": string,"created_at"?: string,"description_pt"?: string,"extra_fields"?: NonNullable<Json>,"key": string,"kind": string,"name_pt": string,"owner_role": string,"parent_list_key"?: string | null,"sort_order"?: number,"sum_rule"?: Json | null,"updated_at"?: string,"used_by"?: (string)[]
                  }
                  Update: {
                    "allow_suggestions"?: boolean,"allow_synonyms"?: boolean,"area"?: string,"created_at"?: string,"description_pt"?: string,"extra_fields"?: NonNullable<Json>,"key"?: string,"kind"?: string,"name_pt"?: string,"owner_role"?: string,"parent_list_key"?: string | null,"sort_order"?: number,"sum_rule"?: Json | null,"updated_at"?: string,"used_by"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "catalog_lists_parent_list_key_fkey"
      columns: ["parent_list_key"]
isOneToOne: false
      referencedRelation: "catalog_lists"
      referencedColumns: ["key"]
    }
                  ]
                },"catalog_suggestions": {
                  Row: {
                    "created_at": string,"handled_at": string | null,"handled_by": string | null,"id": string,"lang": string,"last_requested_at": string,"list_key": string,"merged_into": string | null,"normalized": string,"status": string,"text": string,"times_requested": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"lang"?: string,"last_requested_at"?: string,"list_key": string,"merged_into"?: string | null,"normalized": string,"status"?: string,"text": string,"times_requested"?: number
                  }
                  Update: {
                    "created_at"?: string,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"lang"?: string,"last_requested_at"?: string,"list_key"?: string,"merged_into"?: string | null,"normalized"?: string,"status"?: string,"text"?: string,"times_requested"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "catalog_suggestions_handled_by_fkey"
      columns: ["handled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "catalog_suggestions_list_key_fkey"
      columns: ["list_key"]
isOneToOne: false
      referencedRelation: "catalog_lists"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "catalog_suggestions_merged_into_fkey"
      columns: ["merged_into"]
isOneToOne: false
      referencedRelation: "catalog_items"
      referencedColumns: ["id"]
    }
                  ]
                },"change_orders": {
                  Row: {
                    "amount_cents": number,"chapter_key": string,"created_at": string,"created_by": string | null,"decided_at": string | null,"decided_by": string | null,"description": string,"extra_days": number,"id": string,"photo_path": string | null,"refusal_reason": string | null,"reminded_at": string | null,"sent_at": string | null,"status": string,"updated_at": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"chapter_key"?: string,"created_at"?: string,"created_by"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"description": string,"extra_days"?: number,"id"?: string,"photo_path"?: string | null,"refusal_reason"?: string | null,"reminded_at"?: string | null,"sent_at"?: string | null,"status"?: string,"updated_at"?: string,"work_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"chapter_key"?: string,"created_at"?: string,"created_by"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"description"?: string,"extra_days"?: number,"id"?: string,"photo_path"?: string | null,"refusal_reason"?: string | null,"reminded_at"?: string | null,"sent_at"?: string | null,"status"?: string,"updated_at"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "change_orders_chapter_key_fkey"
      columns: ["chapter_key"]
isOneToOne: false
      referencedRelation: "quote_chapters"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "change_orders_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "change_orders_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "change_orders_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "site_works"
      referencedColumns: ["id"]
    }
                  ]
                },"complaints": {
                  Row: {
                    "body": string,"booking_id": string,"client_id": string,"created_at": string,"id": string,"ref": string,"resolution": string | null,"resolved_at": string | null,"resolved_by": string | null,"status": string,"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"booking_id": string,"client_id": string,"created_at"?: string,"id"?: string,"ref"?: string,"resolution"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: string,"type": string,"updated_at"?: string
                  }
                  Update: {
                    "body"?: string,"booking_id"?: string,"client_id"?: string,"created_at"?: string,"id"?: string,"ref"?: string,"resolution"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: string,"type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "complaints_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "complaints_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "complaints_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"cost_plan_lines": {
                  Row: {
                    "budget_cents": number,"chapter_key": string,"updated_at": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "budget_cents"?: number,"chapter_key": string,"updated_at"?: string,"work_id": string
                  }
                  Update: {
                    "budget_cents"?: number,"chapter_key"?: string,"updated_at"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cost_plan_lines_chapter_key_fkey"
      columns: ["chapter_key"]
isOneToOne: false
      referencedRelation: "quote_chapters"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "cost_plan_lines_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "site_works"
      referencedColumns: ["id"]
    }
                  ]
                },"crew_assignments": {
                  Row: {
                    "created_at": string,"crew_member_id": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"crew_member_id": string,"work_id": string
                  }
                  Update: {
                    "created_at"?: string,"crew_member_id"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "crew_assignments_crew_member_id_fkey"
      columns: ["crew_member_id"]
isOneToOne: false
      referencedRelation: "crew_members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "crew_assignments_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "site_works"
      referencedColumns: ["id"]
    }
                  ]
                },"crew_credentials": {
                  Row: {
                    "builder_id": string,"crew_member_id": string,"pin_hash": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "builder_id": string,"crew_member_id": string,"pin_hash": string,"updated_at"?: string
                  }
                  Update: {
                    "builder_id"?: string,"crew_member_id"?: string,"pin_hash"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "crew_credentials_builder_id_fkey"
      columns: ["builder_id"]
isOneToOne: false
      referencedRelation: "builders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "crew_credentials_crew_member_id_fkey"
      columns: ["crew_member_id"]
isOneToOne: true
      referencedRelation: "crew_members"
      referencedColumns: ["id"]
    }
                  ]
                },"crew_login_attempts": {
                  Row: {
                    "created_at": string,"id": number,"key": string,"success": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"key": string,"success": boolean
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"key"?: string,"success"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"crew_members": {
                  Row: {
                    "active": boolean,"builder_id": string,"created_at": string,"id": string,"lead": boolean,"name": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"builder_id": string,"created_at"?: string,"id"?: string,"lead"?: boolean,"name": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "active"?: boolean,"builder_id"?: string,"created_at"?: string,"id"?: string,"lead"?: boolean,"name"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "crew_members_builder_id_fkey"
      columns: ["builder_id"]
isOneToOne: false
      referencedRelation: "builders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "crew_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"crew_rates": {
                  Row: {
                    "crew_member_id": string,"hourly_cost_cents": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "crew_member_id": string,"hourly_cost_cents"?: number,"updated_at"?: string
                  }
                  Update: {
                    "crew_member_id"?: string,"hourly_cost_cents"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "crew_rates_crew_member_id_fkey"
      columns: ["crew_member_id"]
isOneToOne: true
      referencedRelation: "crew_members"
      referencedColumns: ["id"]
    }
                  ]
                },"districts": {
                  Row: {
                    "active": boolean,"code": string,"name": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"name": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"name"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"eco_offers": {
                  Row: {
                    "builder_id": string,"checklist": NonNullable<Json>,"created_at": string,"decided_at": string | null,"decided_by": string | null,"has_precert": boolean,"id": string,"level": string | null,"price_m2_cents": number,"ref": string,"rejection_reason": string | null,"solution": string,"status": string,"typologies": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "builder_id": string,"checklist"?: NonNullable<Json>,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"has_precert"?: boolean,"id"?: string,"level"?: string | null,"price_m2_cents": number,"ref"?: string,"rejection_reason"?: string | null,"solution": string,"status"?: string,"typologies": string,"updated_at"?: string
                  }
                  Update: {
                    "builder_id"?: string,"checklist"?: NonNullable<Json>,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"has_precert"?: boolean,"id"?: string,"level"?: string | null,"price_m2_cents"?: number,"ref"?: string,"rejection_reason"?: string | null,"solution"?: string,"status"?: string,"typologies"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "eco_offers_builder_id_fkey"
      columns: ["builder_id"]
isOneToOne: false
      referencedRelation: "builders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eco_offers_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eco_offers_solution_fkey"
      columns: ["solution"]
isOneToOne: false
      referencedRelation: "build_solutions"
      referencedColumns: ["key"]
    }
                  ]
                },"email_outbox": {
                  Row: {
                    "created_at": string,"id": string,"params": NonNullable<Json>,"sent_at": string | null,"status": string,"template": string,"to_email": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"params"?: NonNullable<Json>,"sent_at"?: string | null,"status"?: string,"template": string,"to_email": string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"params"?: NonNullable<Json>,"sent_at"?: string | null,"status"?: string,"template"?: string,"to_email"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "email_outbox_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"escrow_movements": {
                  Row: {
                    "amount_cents": number,"created_at": string,"id": string,"inspection_id": string | null,"project_id": string,"stage_id": string | null,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"id"?: string,"inspection_id"?: string | null,"project_id": string,"stage_id"?: string | null,"type": string
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"id"?: string,"inspection_id"?: string | null,"project_id"?: string,"stage_id"?: string | null,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "escrow_movements_inspection_id_fkey"
      columns: ["inspection_id"]
isOneToOne: false
      referencedRelation: "inspections"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "escrow_movements_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "escrow_movements_stage_id_fkey"
      columns: ["stage_id"]
isOneToOne: false
      referencedRelation: "project_stages"
      referencedColumns: ["id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "chapter_key": string,"client_ref": string | null,"created_at": string,"created_by": string | null,"id": string,"kind": string,"net_cents": number | null,"receipt_path": string | null,"source": string,"spent_on": string,"status": string,"supplier": string | null,"supplier_nif": string | null,"total_cents": number,"updated_at": string,"vat_cents": number | null,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "chapter_key": string,"client_ref"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"kind"?: string,"net_cents"?: number | null,"receipt_path"?: string | null,"source"?: string,"spent_on"?: string,"status"?: string,"supplier"?: string | null,"supplier_nif"?: string | null,"total_cents": number,"updated_at"?: string,"vat_cents"?: number | null,"work_id": string
                  }
                  Update: {
                    "chapter_key"?: string,"client_ref"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"kind"?: string,"net_cents"?: number | null,"receipt_path"?: string | null,"source"?: string,"spent_on"?: string,"status"?: string,"supplier"?: string | null,"supplier_nif"?: string | null,"total_cents"?: number,"updated_at"?: string,"vat_cents"?: number | null,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_chapter_key_fkey"
      columns: ["chapter_key"]
isOneToOne: false
      referencedRelation: "quote_chapters"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "expenses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "site_works"
      referencedColumns: ["id"]
    }
                  ]
                },"external_project_stages": {
                  Row: {
                    "external_project_id": string,"id": string,"name": string,"ord": number,"pct": number,"planned_end_on": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "external_project_id": string,"id"?: string,"name": string,"ord": number,"pct": number,"planned_end_on"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "external_project_id"?: string,"id"?: string,"name"?: string,"ord"?: number,"pct"?: number,"planned_end_on"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "external_project_stages_external_project_id_fkey"
      columns: ["external_project_id"]
isOneToOne: false
      referencedRelation: "external_projects"
      referencedColumns: ["id"]
    }
                  ]
                },"external_projects": {
                  Row: {
                    "address": string | null,"builder_id": string,"client_name": string | null,"contract_value_cents": number,"created_at": string,"created_by": string | null,"due_on": string | null,"id": string,"municipality": string | null,"name": string,"starts_on": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"builder_id": string,"client_name"?: string | null,"contract_value_cents": number,"created_at"?: string,"created_by"?: string | null,"due_on"?: string | null,"id"?: string,"municipality"?: string | null,"name": string,"starts_on"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"builder_id"?: string,"client_name"?: string | null,"contract_value_cents"?: number,"created_at"?: string,"created_by"?: string | null,"due_on"?: string | null,"id"?: string,"municipality"?: string | null,"name"?: string,"starts_on"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "external_projects_builder_id_fkey"
      columns: ["builder_id"]
isOneToOne: false
      referencedRelation: "builders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "external_projects_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"families": {
                  Row: {
                    "alert": string | null,"alert_key": string | null,"created_at": string,"district": string,"id": string,"mediator_id": string | null,"municipality": string,"name": string,"next_action": string | null,"next_action_key": string | null,"next_action_params": Json | null,"stage": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alert"?: string | null,"alert_key"?: string | null,"created_at"?: string,"district": string,"id"?: string,"mediator_id"?: string | null,"municipality": string,"name": string,"next_action"?: string | null,"next_action_key"?: string | null,"next_action_params"?: Json | null,"stage"?: number,"updated_at"?: string
                  }
                  Update: {
                    "alert"?: string | null,"alert_key"?: string | null,"created_at"?: string,"district"?: string,"id"?: string,"mediator_id"?: string | null,"municipality"?: string,"name"?: string,"next_action"?: string | null,"next_action_key"?: string | null,"next_action_params"?: Json | null,"stage"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "families_mediator_id_fkey"
      columns: ["mediator_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"family_documents": {
                  Row: {
                    "created_at": string,"family_id": string,"file_key": string | null,"file_name": string | null,"id": string,"sort": number,"status": string,"type_key": string,"updated_at": string,"uploaded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"family_id": string,"file_key"?: string | null,"file_name"?: string | null,"id"?: string,"sort"?: number,"status"?: string,"type_key": string,"updated_at"?: string,"uploaded_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"family_id"?: string,"file_key"?: string | null,"file_name"?: string | null,"id"?: string,"sort"?: number,"status"?: string,"type_key"?: string,"updated_at"?: string,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "family_documents_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "family_documents_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"family_members": {
                  Row: {
                    "created_at": string,"family_id": string,"id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"family_id": string,"id"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"family_id"?: string,"id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "family_members_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "family_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"family_messages": {
                  Row: {
                    "author_id": string | null,"author_role": string,"body": string,"body_key": string | null,"body_params": Json | null,"created_at": string,"family_id": string,"id": string,"read_by_family_at": string | null,"read_by_mediator_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"author_role": string,"body": string,"body_key"?: string | null,"body_params"?: Json | null,"created_at"?: string,"family_id": string,"id"?: string,"read_by_family_at"?: string | null,"read_by_mediator_at"?: string | null
                  }
                  Update: {
                    "author_id"?: string | null,"author_role"?: string,"body"?: string,"body_key"?: string | null,"body_params"?: Json | null,"created_at"?: string,"family_id"?: string,"id"?: string,"read_by_family_at"?: string | null,"read_by_mediator_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "family_messages_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "family_messages_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    }
                  ]
                },"family_tasks": {
                  Row: {
                    "created_at": string,"created_by": string | null,"done": boolean,"done_at": string | null,"due_date": string | null,"family_id": string,"id": string,"owner": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"done"?: boolean,"done_at"?: string | null,"due_date"?: string | null,"family_id": string,"id"?: string,"owner": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"done"?: boolean,"done_at"?: string | null,"due_date"?: string | null,"family_id"?: string,"id"?: string,"owner"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "family_tasks_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "family_tasks_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    }
                  ]
                },"inspections": {
                  Row: {
                    "assessment": string | null,"checklist": NonNullable<Json>,"checklist_keys": (string)[],"created_at": string,"decided_at": string | null,"id": string,"inspector_id": string | null,"photos": (string)[],"project_id": string,"requested_at": string,"requested_by": string | null,"stage_id": string,"status": string,"updated_at": string,"visit_due_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assessment"?: string | null,"checklist"?: NonNullable<Json>,"checklist_keys"?: (string)[],"created_at"?: string,"decided_at"?: string | null,"id"?: string,"inspector_id"?: string | null,"photos"?: (string)[],"project_id": string,"requested_at"?: string,"requested_by"?: string | null,"stage_id": string,"status"?: string,"updated_at"?: string,"visit_due_at": string
                  }
                  Update: {
                    "assessment"?: string | null,"checklist"?: NonNullable<Json>,"checklist_keys"?: (string)[],"created_at"?: string,"decided_at"?: string | null,"id"?: string,"inspector_id"?: string | null,"photos"?: (string)[],"project_id"?: string,"requested_at"?: string,"requested_by"?: string | null,"stage_id"?: string,"status"?: string,"updated_at"?: string,"visit_due_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inspections_inspector_id_fkey"
      columns: ["inspector_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inspections_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inspections_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inspections_stage_id_fkey"
      columns: ["stage_id"]
isOneToOne: false
      referencedRelation: "project_stages"
      referencedColumns: ["id"]
    }
                  ]
                },"job_offer_includes": {
                  Row: {
                    "item_id": string,"list_key": string,"offer_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "item_id": string,"list_key"?: string,"offer_id": string
                  }
                  Update: {
                    "item_id"?: string,"list_key"?: string,"offer_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "job_offer_includes_list_key_item_id_fkey"
      columns: ["list_key","item_id"]
isOneToOne: false
      referencedRelation: "catalog_items"
      referencedColumns: ["list_key","id"]
    },{
      foreignKeyName: "job_offer_includes_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "job_offers"
      referencedColumns: ["id"]
    }
                  ]
                },"job_offer_trades": {
                  Row: {
                    "list_key": string,"offer_id": string,"trade_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "list_key"?: string,"offer_id": string,"trade_id": string
                  }
                  Update: {
                    "list_key"?: string,"offer_id"?: string,"trade_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "job_offer_trades_list_key_trade_id_fkey"
      columns: ["list_key","trade_id"]
isOneToOne: false
      referencedRelation: "catalog_items"
      referencedColumns: ["list_key","id"]
    },{
      foreignKeyName: "job_offer_trades_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "job_offers"
      referencedColumns: ["id"]
    }
                  ]
                },"job_offers": {
                  Row: {
                    "business_id": string,"concelho_id": string,"contract_type": string | null,"created_at": string,"created_by": string | null,"duration_months": number | null,"id": string,"kind": string,"notes": string | null,"price_mode": string | null,"price_value_cents": number | null,"published_at": string | null,"requirements": NonNullable<Json>,"review_reason": string | null,"salary_max_cents": number | null,"salary_min_cents": number | null,"schedule": string | null,"start_date": string,"status": string,"updated_at": string,"vacancies": number
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"concelho_id": string,"contract_type"?: string | null,"created_at"?: string,"created_by"?: string | null,"duration_months"?: number | null,"id"?: string,"kind": string,"notes"?: string | null,"price_mode"?: string | null,"price_value_cents"?: number | null,"published_at"?: string | null,"requirements"?: NonNullable<Json>,"review_reason"?: string | null,"salary_max_cents"?: number | null,"salary_min_cents"?: number | null,"schedule"?: string | null,"start_date": string,"status"?: string,"updated_at"?: string,"vacancies"?: number
                  }
                  Update: {
                    "business_id"?: string,"concelho_id"?: string,"contract_type"?: string | null,"created_at"?: string,"created_by"?: string | null,"duration_months"?: number | null,"id"?: string,"kind"?: string,"notes"?: string | null,"price_mode"?: string | null,"price_value_cents"?: number | null,"published_at"?: string | null,"requirements"?: NonNullable<Json>,"review_reason"?: string | null,"salary_max_cents"?: number | null,"salary_min_cents"?: number | null,"schedule"?: string | null,"start_date"?: string,"status"?: string,"updated_at"?: string,"vacancies"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "job_offers_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "business_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "job_offers_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "business_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "job_offers_concelho_id_fkey"
      columns: ["concelho_id"]
isOneToOne: false
      referencedRelation: "municipalities"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "job_offers_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"job_responses": {
                  Row: {
                    "contact_shared_at": string | null,"created_at": string,"hired_at": string | null,"hired_confirmed_by_worker_at": string | null,"id": string,"offer_id": string,"origin": string,"status": string,"updated_at": string,"worker_user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_shared_at"?: string | null,"created_at"?: string,"hired_at"?: string | null,"hired_confirmed_by_worker_at"?: string | null,"id"?: string,"offer_id": string,"origin": string,"status"?: string,"updated_at"?: string,"worker_user_id": string
                  }
                  Update: {
                    "contact_shared_at"?: string | null,"created_at"?: string,"hired_at"?: string | null,"hired_confirmed_by_worker_at"?: string | null,"id"?: string,"offer_id"?: string,"origin"?: string,"status"?: string,"updated_at"?: string,"worker_user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "job_responses_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "job_offers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "job_responses_worker_user_id_fkey"
      columns: ["worker_user_id"]
isOneToOne: false
      referencedRelation: "worker_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"maintenance_items": {
                  Row: {
                    "category_key": string,"created_at": string,"due_month": string,"id": string,"status": string,"title_key": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_key": string,"created_at"?: string,"due_month": string,"id"?: string,"status"?: string,"title_key": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "category_key"?: string,"created_at"?: string,"due_month"?: string,"id"?: string,"status"?: string,"title_key"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "maintenance_items_category_key_fkey"
      columns: ["category_key"]
isOneToOne: false
      referencedRelation: "service_categories"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "maintenance_items_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"municipalities": {
                  Row: {
                    "active": boolean,"code": string,"district_code": string,"island": string | null,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"district_code": string,"island"?: string | null,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"district_code"?: string,"island"?: string | null,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "municipalities_district_code_fkey"
      columns: ["district_code"]
isOneToOne: false
      referencedRelation: "districts"
      referencedColumns: ["code"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "created_at": string,"id": string,"kind": string,"params": NonNullable<Json>,"push_sent_at": string | null,"read_at": string | null,"url": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"kind": string,"params"?: NonNullable<Json>,"push_sent_at"?: string | null,"read_at"?: string | null,"url"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"kind"?: string,"params"?: NonNullable<Json>,"push_sent_at"?: string | null,"read_at"?: string | null,"url"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"portfolio_works": {
                  Row: {
                    "actual_months": number,"area_m2": number,"builder_id": string,"created_at": string,"energy_class": string | null,"final_price_m2_cents": number,"id": string,"municipality": string | null,"photos": (string)[],"planned_months": number,"solution": string,"typology": string,"verified": boolean,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_months": number,"area_m2": number,"builder_id": string,"created_at"?: string,"energy_class"?: string | null,"final_price_m2_cents": number,"id"?: string,"municipality"?: string | null,"photos"?: (string)[],"planned_months": number,"solution": string,"typology": string,"verified"?: boolean,"year": number
                  }
                  Update: {
                    "actual_months"?: number,"area_m2"?: number,"builder_id"?: string,"created_at"?: string,"energy_class"?: string | null,"final_price_m2_cents"?: number,"id"?: string,"municipality"?: string | null,"photos"?: (string)[],"planned_months"?: number,"solution"?: string,"typology"?: string,"verified"?: boolean,"year"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "portfolio_works_builder_id_fkey"
      columns: ["builder_id"]
isOneToOne: false
      referencedRelation: "builders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "portfolio_works_solution_fkey"
      columns: ["solution"]
isOneToOne: false
      referencedRelation: "build_solutions"
      referencedColumns: ["key"]
    }
                  ]
                },"professional_documents": {
                  Row: {
                    "created_at": string,"file_key": string | null,"id": string,"professional_id": string,"type": string,"updated_at": string,"valid_until": string | null,"verification_status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"file_key"?: string | null,"id"?: string,"professional_id": string,"type": string,"updated_at"?: string,"valid_until"?: string | null,"verification_status"?: string
                  }
                  Update: {
                    "created_at"?: string,"file_key"?: string | null,"id"?: string,"professional_id"?: string,"type"?: string,"updated_at"?: string,"valid_until"?: string | null,"verification_status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "professional_documents_professional_id_fkey"
      columns: ["professional_id"]
isOneToOne: false
      referencedRelation: "professionals"
      referencedColumns: ["id"]
    }
                  ]
                },"professional_members": {
                  Row: {
                    "created_at": string,"id": string,"professional_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"professional_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"professional_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "professional_members_professional_id_fkey"
      columns: ["professional_id"]
isOneToOne: false
      referencedRelation: "professionals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "professional_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"professionals": {
                  Row: {
                    "accepts_emergencies": boolean,"callout_cents": number,"category_key": string,"created_at": string,"district": string,"hourly_rate_cents": number,"id": string,"jobs_count": number,"municipality": string,"name": string,"price_factor": number,"rating": number,"response_minutes": number | null,"status": string,"stripe_account_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepts_emergencies"?: boolean,"callout_cents"?: number,"category_key": string,"created_at"?: string,"district": string,"hourly_rate_cents": number,"id"?: string,"jobs_count"?: number,"municipality": string,"name": string,"price_factor"?: number,"rating"?: number,"response_minutes"?: number | null,"status"?: string,"stripe_account_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "accepts_emergencies"?: boolean,"callout_cents"?: number,"category_key"?: string,"created_at"?: string,"district"?: string,"hourly_rate_cents"?: number,"id"?: string,"jobs_count"?: number,"municipality"?: string,"name"?: string,"price_factor"?: number,"rating"?: number,"response_minutes"?: number | null,"status"?: string,"stripe_account_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "professionals_category_key_fkey"
      columns: ["category_key"]
isOneToOne: false
      referencedRelation: "service_categories"
      referencedColumns: ["key"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"district": string | null,"email": string,"gdpr_consent_at": string | null,"id": string,"is_superadmin": boolean,"locale": string,"name": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"district"?: string | null,"email": string,"gdpr_consent_at"?: string | null,"id": string,"is_superadmin"?: boolean,"locale"?: string,"name"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"district"?: string | null,"email"?: string,"gdpr_consent_at"?: string | null,"id"?: string,"is_superadmin"?: boolean,"locale"?: string,"name"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"project_stages": {
                  Row: {
                    "id": string,"name_key": string,"ord": number,"pct": number,"planned_end_on": string | null,"project_id": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name_key": string,"ord": number,"pct": number,"planned_end_on"?: string | null,"project_id": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "id"?: string,"name_key"?: string,"ord"?: number,"pct"?: number,"planned_end_on"?: string | null,"project_id"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_stages_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"projects": {
                  Row: {
                    "builder_id": string,"contract_value_cents": number,"created_at": string,"district": string,"due_on": string | null,"escrow_ref": string | null,"family_id": string,"guarantee_policy_ref": string | null,"id": string,"inspector_id": string | null,"mediation_fee_pct": number,"municipality": string,"quote_id": string | null,"starts_on": string | null,"success_fee_pct": number,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "builder_id": string,"contract_value_cents": number,"created_at"?: string,"district": string,"due_on"?: string | null,"escrow_ref"?: string | null,"family_id": string,"guarantee_policy_ref"?: string | null,"id"?: string,"inspector_id"?: string | null,"mediation_fee_pct": number,"municipality": string,"quote_id"?: string | null,"starts_on"?: string | null,"success_fee_pct": number,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "builder_id"?: string,"contract_value_cents"?: number,"created_at"?: string,"district"?: string,"due_on"?: string | null,"escrow_ref"?: string | null,"family_id"?: string,"guarantee_policy_ref"?: string | null,"id"?: string,"inspector_id"?: string | null,"mediation_fee_pct"?: number,"municipality"?: string,"quote_id"?: string | null,"starts_on"?: string | null,"success_fee_pct"?: number,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "projects_builder_id_fkey"
      columns: ["builder_id"]
isOneToOne: false
      referencedRelation: "builders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projects_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projects_inspector_id_fkey"
      columns: ["inspector_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projects_quote_id_fkey"
      columns: ["quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id"]
    }
                  ]
                },"push_tokens": {
                  Row: {
                    "created_at": string,"last_seen_at": string,"platform": string,"token": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"last_seen_at"?: string,"platform": string,"token": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"last_seen_at"?: string,"platform"?: string,"token"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"quote_chapters": {
                  Row: {
                    "active": boolean,"key": string,"share": number,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"key": string,"share": number,"sort": number
                  }
                  Update: {
                    "active"?: boolean,"key"?: string,"share"?: number,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"quote_lines": {
                  Row: {
                    "amount_cents": number,"chapter_key": string,"quote_id": string,"state": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents"?: number,"chapter_key": string,"quote_id": string,"state": string
                  }
                  Update: {
                    "amount_cents"?: number,"chapter_key"?: string,"quote_id"?: string,"state"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_lines_chapter_key_fkey"
      columns: ["chapter_key"]
isOneToOne: false
      referencedRelation: "quote_chapters"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "quote_lines_quote_id_fkey"
      columns: ["quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id"]
    }
                  ]
                },"quote_requests": {
                  Row: {
                    "area_m2": number,"budget_max_cents": number,"budget_min_cents": number,"builder_id": string,"created_at": string,"created_by": string | null,"district": string,"family_id": string,"has_pip": boolean,"id": string,"ref": string,"solution": string,"status": string,"typology": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area_m2": number,"budget_max_cents": number,"budget_min_cents": number,"builder_id": string,"created_at"?: string,"created_by"?: string | null,"district": string,"family_id": string,"has_pip"?: boolean,"id"?: string,"ref"?: string,"solution": string,"status"?: string,"typology": string,"updated_at"?: string
                  }
                  Update: {
                    "area_m2"?: number,"budget_max_cents"?: number,"budget_min_cents"?: number,"builder_id"?: string,"created_at"?: string,"created_by"?: string | null,"district"?: string,"family_id"?: string,"has_pip"?: boolean,"id"?: string,"ref"?: string,"solution"?: string,"status"?: string,"typology"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_requests_builder_id_fkey"
      columns: ["builder_id"]
isOneToOne: false
      referencedRelation: "builders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quote_requests_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quote_requests_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quote_requests_solution_fkey"
      columns: ["solution"]
isOneToOne: false
      referencedRelation: "build_solutions"
      referencedColumns: ["key"]
    }
                  ]
                },"quotes": {
                  Row: {
                    "builder_id": string,"created_at": string,"created_by": string | null,"id": string,"quote_request_id": string,"total_turnkey_cents": number,"valid_until": string,"weeks": number
                  }
                  ComputedFields: never
                  Insert: {
                    "builder_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"quote_request_id": string,"total_turnkey_cents": number,"valid_until": string,"weeks": number
                  }
                  Update: {
                    "builder_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"quote_request_id"?: string,"total_turnkey_cents"?: number,"valid_until"?: string,"weeks"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotes_builder_id_fkey"
      columns: ["builder_id"]
isOneToOne: false
      referencedRelation: "builders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotes_quote_request_id_fkey"
      columns: ["quote_request_id"]
isOneToOne: true
      referencedRelation: "quote_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"details": string | null,"handled_at": string | null,"handled_by": string | null,"id": string,"reason": string,"reporter_id": string,"status": string,"target_id": string,"target_kind": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string | null,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"reason": string,"reporter_id"?: string,"status"?: string,"target_id": string,"target_kind": string
                  }
                  Update: {
                    "created_at"?: string,"details"?: string | null,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"reason"?: string,"reporter_id"?: string,"status"?: string,"target_id"?: string,"target_kind"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_handled_by_fkey"
      columns: ["handled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"review_reports": {
                  Row: {
                    "created_at": string,"decided_at": string | null,"decided_by": string | null,"id": string,"reason": string,"ref": string,"reported_by": string | null,"review_id": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"reason": string,"ref"?: string,"reported_by"?: string | null,"review_id": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"reason"?: string,"ref"?: string,"reported_by"?: string | null,"review_id"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_reports_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_reports_reported_by_fkey"
      columns: ["reported_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_reports_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "builder_reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"room_problems": {
                  Row: {
                    "active": boolean,"category_key": string,"key": string,"room_key": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"category_key": string,"key": string,"room_key": string,"sort": number
                  }
                  Update: {
                    "active"?: boolean,"category_key"?: string,"key"?: string,"room_key"?: string,"sort"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "room_problems_category_key_fkey"
      columns: ["category_key"]
isOneToOne: false
      referencedRelation: "service_categories"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "room_problems_room_key_fkey"
      columns: ["room_key"]
isOneToOne: false
      referencedRelation: "rooms"
      referencedColumns: ["key"]
    }
                  ]
                },"rooms": {
                  Row: {
                    "key": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"sort": number
                  }
                  Update: {
                    "key"?: string,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"service_catalog": {
                  Row: {
                    "active": boolean,"category_key": string,"key": string,"ref_price_cents": number,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"category_key": string,"key": string,"ref_price_cents": number,"sort": number
                  }
                  Update: {
                    "active"?: boolean,"category_key"?: string,"key"?: string,"ref_price_cents"?: number,"sort"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_catalog_category_key_fkey"
      columns: ["category_key"]
isOneToOne: false
      referencedRelation: "service_categories"
      referencedColumns: ["key"]
    }
                  ]
                },"service_categories": {
                  Row: {
                    "active": boolean,"key": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"key": string,"sort": number
                  }
                  Update: {
                    "active"?: boolean,"key"?: string,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"service_offers": {
                  Row: {
                    "created_at": string,"id": string,"price_cents": number,"professional_id": string,"service_key": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"price_cents": number,"professional_id": string,"service_key": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"price_cents"?: number,"professional_id"?: string,"service_key"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_offers_professional_id_fkey"
      columns: ["professional_id"]
isOneToOne: false
      referencedRelation: "professionals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "service_offers_service_key_fkey"
      columns: ["service_key"]
isOneToOne: false
      referencedRelation: "service_catalog"
      referencedColumns: ["key"]
    }
                  ]
                },"service_proposals": {
                  Row: {
                    "amount_cents": number,"chosen": boolean,"created_at": string,"duration": string,"id": string,"includes": string,"professional_id": string,"request_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"chosen"?: boolean,"created_at"?: string,"duration"?: string,"id"?: string,"includes"?: string,"professional_id": string,"request_id": string,"updated_at"?: string
                  }
                  Update: {
                    "amount_cents"?: number,"chosen"?: boolean,"created_at"?: string,"duration"?: string,"id"?: string,"includes"?: string,"professional_id"?: string,"request_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_proposals_professional_id_fkey"
      columns: ["professional_id"]
isOneToOne: false
      referencedRelation: "professionals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "service_proposals_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "service_quote_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"service_quote_request_targets": {
                  Row: {
                    "created_at": string,"id": string,"professional_id": string,"request_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"professional_id": string,"request_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"professional_id"?: string,"request_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_quote_request_targets_professional_id_fkey"
      columns: ["professional_id"]
isOneToOne: false
      referencedRelation: "professionals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "service_quote_request_targets_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "service_quote_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"service_quote_requests": {
                  Row: {
                    "category_key": string,"client_id": string,"created_at": string,"description": string,"id": string,"status": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_key": string,"client_id": string,"created_at"?: string,"description"?: string,"id"?: string,"status"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "category_key"?: string,"client_id"?: string,"created_at"?: string,"description"?: string,"id"?: string,"status"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_quote_requests_category_key_fkey"
      columns: ["category_key"]
isOneToOne: false
      referencedRelation: "service_categories"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "service_quote_requests_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"service_reviews": {
                  Row: {
                    "author_label": string | null,"body": string,"booking_id": string | null,"client_id": string | null,"created_at": string,"id": string,"professional_id": string,"reply": string | null,"scores": NonNullable<Json>,"stars": number | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_label"?: string | null,"body"?: string,"booking_id"?: string | null,"client_id"?: string | null,"created_at"?: string,"id"?: string,"professional_id": string,"reply"?: string | null,"scores"?: NonNullable<Json>,"stars"?: never,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "author_label"?: string | null,"body"?: string,"booking_id"?: string | null,"client_id"?: string | null,"created_at"?: string,"id"?: string,"professional_id"?: string,"reply"?: string | null,"scores"?: NonNullable<Json>,"stars"?: never,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_reviews_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: true
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "service_reviews_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "service_reviews_professional_id_fkey"
      columns: ["professional_id"]
isOneToOne: false
      referencedRelation: "professionals"
      referencedColumns: ["id"]
    }
                  ]
                },"settings": {
                  Row: {
                    "key": string,"updated_at": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"updated_at"?: string,"value": NonNullable<Json>
                  }
                  Update: {
                    "key"?: string,"updated_at"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"site_diary": {
                  Row: {
                    "created_at": string,"created_by": string | null,"day": string,"id": string,"problems": string | null,"shared_with_family": boolean,"updated_at": string,"who_present": string | null,"work_done": string | null,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"day": string,"id"?: string,"problems"?: string | null,"shared_with_family"?: boolean,"updated_at"?: string,"who_present"?: string | null,"work_done"?: string | null,"work_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"day"?: string,"id"?: string,"problems"?: string | null,"shared_with_family"?: boolean,"updated_at"?: string,"who_present"?: string | null,"work_done"?: string | null,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "site_diary_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "site_diary_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "site_works"
      referencedColumns: ["id"]
    }
                  ]
                },"site_diary_photos": {
                  Row: {
                    "diary_id": string,"id": string,"photo_path": string,"shared": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "diary_id": string,"id"?: string,"photo_path": string,"shared"?: boolean
                  }
                  Update: {
                    "diary_id"?: string,"id"?: string,"photo_path"?: string,"shared"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "site_diary_photos_diary_id_fkey"
      columns: ["diary_id"]
isOneToOne: false
      referencedRelation: "site_diary"
      referencedColumns: ["id"]
    }
                  ]
                },"site_entries": {
                  Row: {
                    "author_id": string,"body": string | null,"client_ref": string | null,"created_at": string,"happened_at": string,"id": string,"kind": string,"photo_path": string | null,"status": string,"updated_at": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string,"body"?: string | null,"client_ref"?: string | null,"created_at"?: string,"happened_at"?: string,"id"?: string,"kind": string,"photo_path"?: string | null,"status"?: string,"updated_at"?: string,"work_id": string
                  }
                  Update: {
                    "author_id"?: string,"body"?: string | null,"client_ref"?: string | null,"created_at"?: string,"happened_at"?: string,"id"?: string,"kind"?: string,"photo_path"?: string | null,"status"?: string,"updated_at"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "site_entries_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "site_entries_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "site_works"
      referencedColumns: ["id"]
    }
                  ]
                },"site_works": {
                  Row: {
                    "active": boolean,"builder_id": string,"created_at": string,"external_project_id": string | null,"id": string,"labour_chapter_key": string,"project_id": string | null,"today_task": string | null,"today_task_on": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"builder_id": string,"created_at"?: string,"external_project_id"?: string | null,"id"?: string,"labour_chapter_key"?: string,"project_id"?: string | null,"today_task"?: string | null,"today_task_on"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"builder_id"?: string,"created_at"?: string,"external_project_id"?: string | null,"id"?: string,"labour_chapter_key"?: string,"project_id"?: string | null,"today_task"?: string | null,"today_task_on"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "site_works_builder_id_fkey"
      columns: ["builder_id"]
isOneToOne: false
      referencedRelation: "builders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "site_works_external_project_id_fkey"
      columns: ["external_project_id"]
isOneToOne: true
      referencedRelation: "external_projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "site_works_labour_chapter_key_fkey"
      columns: ["labour_chapter_key"]
isOneToOne: false
      referencedRelation: "quote_chapters"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "site_works_project_id_fkey"
      columns: ["project_id"]
isOneToOne: true
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"support_cases": {
                  Row: {
                    "area": string,"body": string,"contact_due_at": string | null,"created_at": string,"family_id": string | null,"id": string,"origin": string,"project_id": string | null,"ref": string,"resolution_due_at": string | null,"resolved_at": string | null,"resolved_by": string | null,"status": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "area": string,"body": string,"contact_due_at"?: string | null,"created_at"?: string,"family_id"?: string | null,"id"?: string,"origin": string,"project_id"?: string | null,"ref"?: string,"resolution_due_at"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "area"?: string,"body"?: string,"contact_due_at"?: string | null,"created_at"?: string,"family_id"?: string | null,"id"?: string,"origin"?: string,"project_id"?: string | null,"ref"?: string,"resolution_due_at"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_cases_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_cases_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_cases_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_cases_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"time_entries": {
                  Row: {
                    "chapter_key": string,"client_ref": string | null,"created_at": string,"crew_member_id": string,"day": string,"ended_at": string | null,"id": string,"started_at": string,"updated_at": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "chapter_key": string,"client_ref"?: string | null,"created_at"?: string,"crew_member_id": string,"day": string,"ended_at"?: string | null,"id"?: string,"started_at": string,"updated_at"?: string,"work_id": string
                  }
                  Update: {
                    "chapter_key"?: string,"client_ref"?: string | null,"created_at"?: string,"crew_member_id"?: string,"day"?: string,"ended_at"?: string | null,"id"?: string,"started_at"?: string,"updated_at"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "time_entries_chapter_key_fkey"
      columns: ["chapter_key"]
isOneToOne: false
      referencedRelation: "quote_chapters"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "time_entries_crew_member_id_fkey"
      columns: ["crew_member_id"]
isOneToOne: false
      referencedRelation: "crew_members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "time_entries_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "site_works"
      referencedColumns: ["id"]
    }
                  ]
                },"urgency_types": {
                  Row: {
                    "active": boolean,"category_key": string,"key": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"category_key": string,"key": string,"sort": number
                  }
                  Update: {
                    "active"?: boolean,"category_key"?: string,"key"?: string,"sort"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "urgency_types_category_key_fkey"
      columns: ["category_key"]
isOneToOne: false
      referencedRelation: "service_categories"
      referencedColumns: ["key"]
    }
                  ]
                },"user_area_roles": {
                  Row: {
                    "area": string,"created_at": string,"id": string,"role": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area": string,"created_at"?: string,"id"?: string,"role": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "area"?: string,"created_at"?: string,"id"?: string,"role"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_area_roles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"work_file_cleanup": {
                  Row: {
                    "bucket": string,"created_at": string,"id": string,"path": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket": string,"created_at"?: string,"id"?: string,"path": string
                  }
                  Update: {
                    "bucket"?: string,"created_at"?: string,"id"?: string,"path"?: string
                  }
                  Relationships: [
                    
                  ]
                },"work_references": {
                  Row: {
                    "comment": string | null,"created_at": string,"from_user": string,"id": string,"response_id": string,"to_user": string,"would_recommend": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "comment"?: string | null,"created_at"?: string,"from_user"?: string,"id"?: string,"response_id": string,"to_user": string,"would_recommend": boolean
                  }
                  Update: {
                    "comment"?: string | null,"created_at"?: string,"from_user"?: string,"id"?: string,"response_id"?: string,"to_user"?: string,"would_recommend"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_references_from_user_fkey"
      columns: ["from_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_references_response_id_fkey"
      columns: ["response_id"]
isOneToOne: false
      referencedRelation: "job_responses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_references_to_user_fkey"
      columns: ["to_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"worker_areas": {
                  Row: {
                    "concelho_id": string,"worker_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "concelho_id": string,"worker_id": string
                  }
                  Update: {
                    "concelho_id"?: string,"worker_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "worker_areas_concelho_id_fkey"
      columns: ["concelho_id"]
isOneToOne: false
      referencedRelation: "municipalities"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "worker_areas_worker_id_fkey"
      columns: ["worker_id"]
isOneToOne: false
      referencedRelation: "worker_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"worker_photos": {
                  Row: {
                    "created_at": string,"id": string,"path": string,"sort_order": number,"worker_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"path": string,"sort_order"?: number,"worker_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"path"?: string,"sort_order"?: number,"worker_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "worker_photos_worker_id_fkey"
      columns: ["worker_id"]
isOneToOne: false
      referencedRelation: "worker_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"worker_profiles": {
                  Row: {
                    "about": string | null,"available_from": string | null,"consent_at": string,"created_at": string,"cv_inactive_warned_at": string | null,"display_name": string,"driving_licence": string,"languages": (string)[],"last_active_at": string,"last_digest_at": string | null,"safety_training": boolean,"safety_training_file": string | null,"updated_at": string,"user_id": string,"visible": boolean,"whole_district_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "about"?: string | null,"available_from"?: string | null,"consent_at": string,"created_at"?: string,"cv_inactive_warned_at"?: string | null,"display_name": string,"driving_licence"?: string,"languages"?: (string)[],"last_active_at"?: string,"last_digest_at"?: string | null,"safety_training"?: boolean,"safety_training_file"?: string | null,"updated_at"?: string,"user_id": string,"visible"?: boolean,"whole_district_id"?: string | null
                  }
                  Update: {
                    "about"?: string | null,"available_from"?: string | null,"consent_at"?: string,"created_at"?: string,"cv_inactive_warned_at"?: string | null,"display_name"?: string,"driving_licence"?: string,"languages"?: (string)[],"last_active_at"?: string,"last_digest_at"?: string | null,"safety_training"?: boolean,"safety_training_file"?: string | null,"updated_at"?: string,"user_id"?: string,"visible"?: boolean,"whole_district_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "worker_profiles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "worker_profiles_whole_district_id_fkey"
      columns: ["whole_district_id"]
isOneToOne: false
      referencedRelation: "districts"
      referencedColumns: ["code"]
    }
                  ]
                },"worker_trades": {
                  Row: {
                    "list_key": string,"trade_id": string,"worker_id": string,"years": number
                  }
                  ComputedFields: never
                  Insert: {
                    "list_key"?: string,"trade_id": string,"worker_id": string,"years"?: number
                  }
                  Update: {
                    "list_key"?: string,"trade_id"?: string,"worker_id"?: string,"years"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "worker_trades_list_key_trade_id_fkey"
      columns: ["list_key","trade_id"]
isOneToOne: false
      referencedRelation: "catalog_items"
      referencedColumns: ["list_key","id"]
    },{
      foreignKeyName: "worker_trades_worker_id_fkey"
      columns: ["worker_id"]
isOneToOne: false
      referencedRelation: "worker_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                }
          }
          Views: {
            "business_public": {
                  Row: {
                    "expires_at": string | null,"id": string,"impic_kind": string | null,"impic_number": string | null,"kind": string,"legal_name": string,"nif": string,"verification_status": string,"verified_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "expires_at"?: string | null,"id"?: string | null,"impic_kind"?: string | null,"impic_number"?: string | null,"kind"?: string | null,"legal_name"?: string | null,"nif"?: string | null,"verification_status"?: string | null,"verified_at"?: string | null
                         }
                        Update: {
                           "expires_at"?: string | null,"id"?: string | null,"impic_kind"?: string | null,"impic_number"?: string | null,"kind"?: string | null,"legal_name"?: string | null,"nif"?: string | null,"verification_status"?: string | null,"verified_at"?: string | null
                         }
                        Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "accept_build_quote":
{ Args: { "p_request_id": string }; Returns: undefined
                           },
"account_checklist":
{ Args: { "p_type": string }; Returns: (string)[]
                           },
"add_business_hours":
{ Args: { "p_from": string,"p_hours": number }; Returns: string
                           },
"admin_users":
{ Args: Record<PropertyKey, never>; Returns: {
              "build_role": string,"email": string,"id": string,"is_superadmin": boolean,"name": string,"services_role": string
            }[]
                           },
"admin_works_health":
{ Args: Record<PropertyKey, never>; Returns: {
              "builder_id": string,"builder_name": string,"delay_days": number,"deviation_pct": number,"family_name": string,"light": string,"open_problems": number,"pending_change_orders": number,"progress_pct": number,"project_id": string,"risk": number,"stage_name_key": string,"stage_ord": number,"title": string,"work_id": string
            }[]
                           },
"advance_family_stage":
{ Args: { "p_family_id": string }; Returns: number
                           },
"approve_stage":
{ Args: { "p_assessment": string,"p_checklist": Json,"p_inspection_id": string,"p_photos"?: (string)[] }; Returns: number
                           },
"area_roles":
{ Args: { "p_area": string }; Returns: (string)[]
                           },
"attach_family_document":
{ Args: { "p_file_key": string,"p_file_name": string,"p_type_key": string }; Returns: string
                           },
"book_mediator_call":
{ Args: { "p_starts_at": string,"p_subject": string }; Returns: string
                           },
"booking_transition":
{ Args: { "p_booking_id": string,"p_to": string }; Returns: undefined
                           },
"business_is_valid":
{ Args: { "p_business_id": string }; Returns: boolean
                           },
"can_manage_list":
{ Args: { "p_list_key": string }; Returns: boolean
                           },
"can_publish":
{ Args: { "p_business_id": string,"p_kind"?: string }; Returns: boolean
                           },
"can_see_family":
{ Args: { "p_family_id": string }; Returns: boolean
                           },
"can_see_family_folder":
{ Args: { "p_folder": string }; Returns: boolean
                           },
"can_see_project":
{ Args: { "p_project_id": string }; Returns: boolean
                           },
"can_see_project_folder":
{ Args: { "p_folder": string }; Returns: boolean
                           },
"can_see_quote_request":
{ Args: { "p_request_id": string }; Returns: boolean
                           },
"can_upload_inspection_photo":
{ Args: { "p_inspection": string,"p_project": string }; Returns: boolean
                           },
"can_write_reference":
{ Args: { "p_response_id": string,"p_to_user": string }; Returns: boolean
                           },
"can_write_work_folder":
{ Args: { "p_folder": string }; Returns: boolean
                           },
"catalog_admin_lists":
{ Args: Record<PropertyKey, never>; Returns: {
              "area": string,"items": number,"key": string,"kind": string,"name_pt": string,"open_suggestions": number,"sort_order": number
            }[]
                           },
"catalog_count_uses":
{ Args: { "p_list_key": string }; Returns: {
              "key": string,"uses": number
            }[]
                           },
"catalog_delete_item":
{ Args: { "p_id": string,"p_reason"?: string }; Returns: undefined
                           },
"catalog_extra_error":
{ Args: { "p_extra": Json,"p_fields": Json }; Returns: string
                           },
"catalog_handle_suggestion":
{ Args: { "p_action": string,"p_id": string,"p_item_id"?: string,"p_labels"?: Json }; Returns: string
                           },
"catalog_label":
{ Args: { "p_item_id": string,"p_lang": string }; Returns: string
                           },
"catalog_list":
{ Args: { "p_lang"?: string,"p_list_key": string }; Returns: {
              "extra": Json,"id": string,"key": string,"label": string,"parent_key": string,"sort_order": number,"synonyms": (string)[]
            }[]
                           },
"catalog_move_item":
{ Args: { "p_direction": number,"p_id": string,"p_reason"?: string }; Returns: undefined
                           },
"catalog_normalize":
{ Args: { "p_text": string }; Returns: string
                           },
"catalog_save_item":
{ Args: { "p_active"?: boolean,"p_extra"?: Json,"p_id": string,"p_labels": Json,"p_list_key": string,"p_parent_id"?: string,"p_reason"?: string,"p_synonyms"?: (string)[] }; Returns: string
                           },
"catalog_set_active":
{ Args: { "p_active": boolean,"p_id": string,"p_reason"?: string }; Returns: undefined
                           },
"catalog_set_reason":
{ Args: { "p_reason": string }; Returns: undefined
                           },
"catalog_slug":
{ Args: { "p_text": string }; Returns: string
                           },
"catalog_snapshot":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"catalog_suggest":
{ Args: { "p_lang"?: string,"p_list_key": string,"p_text": string }; Returns: Json
                           },
"catalog_update_extras":
{ Args: { "p_changes": Json,"p_list_key": string,"p_reason"?: string }; Returns: number
                           },
"catalog_usage":
{ Args: { "p_list_key": string }; Returns: {
              "item_id": string,"key": string,"uses": number
            }[]
                           },
"choose_proposal":
{ Args: { "p_proposal_id": string }; Returns: string
                           },
"clear_family_alert":
{ Args: { "p_family_id": string }; Returns: undefined
                           },
"close_inspection":
{ Args: { "p_assessment": string,"p_checklist": Json,"p_inspection_id": string,"p_photos": (string)[],"p_status": string }; Returns: {
              "assessment": string | null,
"checklist": NonNullable<Json>,
"checklist_keys": (string)[],
"created_at": string,
"decided_at": string | null,
"id": string,
"inspector_id": string | null,
"photos": (string)[],
"project_id": string,
"requested_at": string,
"requested_by": string | null,
"stage_id": string,
"status": string,
"updated_at": string,
"visit_due_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "inspections"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_booking":
{ Args: { "p_description"?: string,"p_kind": string,"p_photos"?: (string)[],"p_professional_id": string,"p_service_key"?: string,"p_slot_id"?: string,"p_urgency_key"?: string }; Returns: string
                           },
"create_build_quote_request":
{ Args: { "p_area_m2": number,"p_budget_max_cents": number,"p_budget_min_cents": number,"p_builder_id": string,"p_solution": string,"p_typology": string }; Returns: Json
                           },
"create_external_project":
{ Args: { "p_address": string,"p_client_name": string,"p_due_on": string,"p_municipality": string,"p_name": string,"p_stages": Json,"p_starts_on": string,"p_value_cents": number }; Returns: string
                           },
"create_family_task":
{ Args: { "p_due": string,"p_family_id": string,"p_owner": string,"p_title": string }; Returns: string
                           },
"create_project_stages":
{ Args: { "p_project_id": string }; Returns: number
                           },
"create_quote_request":
{ Args: { "p_category_key": string,"p_description": string,"p_title": string }; Returns: Json
                           },
"crew_clock":
{ Args: { "p_at": string,"p_client_ref": string,"p_kind": string,"p_work_id": string }; Returns: undefined
                           },
"crew_find_by_pin":
{ Args: { "p_pin": string,"p_team_code": string }; Returns: {
              "crew_member_id": string,"email": string,"user_id": string
            }[]
                           },
"crew_set_pin":
{ Args: { "p_crew_member_id": string,"p_pin": string }; Returns: boolean
                           },
"crew_today":
{ Args: Record<PropertyKey, never>; Returns: {
              "builder_name": string,"checked_in_at": string,"crew_member_id": string,"is_lead": boolean,"member_name": string,"municipality": string,"title": string,"today_task": string,"work_id": string
            }[]
                           },
"current_actor":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"decide_account_request":
{ Args: { "p_checks"?: (string)[],"p_decision": string,"p_message"?: string,"p_reason"?: string,"p_request_id": string,"p_role"?: string }; Returns: Json
                           },
"decide_area_access_request":
{ Args: { "p_decision": string,"p_request_id": string,"p_role"?: string }; Returns: undefined
                           },
"decide_change_order":
{ Args: { "p_decision": string,"p_id": string,"p_reason"?: string }; Returns: undefined
                           },
"decide_eco_offer":
{ Args: { "p_decision": string,"p_offer_id": string,"p_reason"?: string }; Returns: undefined
                           },
"decide_review_report":
{ Args: { "p_decision": string,"p_report_id": string }; Returns: undefined
                           },
"family_mediator":
{ Args: { "p_family_id": string }; Returns: {
              "id": string,"name": string
            }[]
                           },
"grant_area_role":
{ Args: { "p_area": string,"p_data": Json,"p_role": string,"p_user_id": string }; Returns: undefined
                           },
"has_role":
{ Args: { "p_area": string,"p_roles": (string)[] }; Returns: boolean
                           },
"import_territory":
{ Args: { "p_rows": Json }; Returns: Json
                           },
"inspection_reports":
{ Args: { "p_project_id"?: string }; Returns: {
              "assessment": string,"decided_at": string,"id": string,"inspector_name": string,"photos": (string)[],"project_id": string,"stage_key": string,"stage_ord": number,"status": string
            }[]
                           },
"is_area_admin":
{ Args: { "p_area": string }; Returns: boolean
                           },
"is_builder_manager":
{ Args: { "p_builder_id": string }; Returns: boolean
                           },
"is_builder_member":
{ Args: { "p_builder_id": string }; Returns: boolean
                           },
"is_builder_pro":
{ Args: { "p_builder_id": string }; Returns: boolean
                           },
"is_family_mediator":
{ Args: { "p_family_id": string }; Returns: boolean
                           },
"is_family_member":
{ Args: { "p_family_id": string }; Returns: boolean
                           },
"is_professional_member":
{ Args: { "p_professional_id": string }; Returns: boolean
                           },
"is_project_inspector":
{ Args: { "p_project_id": string }; Returns: boolean
                           },
"is_project_party":
{ Args: { "p_project_id": string }; Returns: boolean
                           },
"is_quote_target":
{ Args: { "p_request_id": string }; Returns: boolean
                           },
"is_shared_work_photo":
{ Args: { "p_path": string }; Returns: boolean
                           },
"is_superadmin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_work_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_work_crew":
{ Args: { "p_work_id": string }; Returns: boolean
                           },
"is_work_manager":
{ Args: { "p_work_id": string }; Returns: boolean
                           },
"is_work_manager_folder":
{ Args: { "p_folder": string }; Returns: boolean
                           },
"is_work_party":
{ Args: { "p_work_id": string }; Returns: boolean
                           },
"is_work_writable":
{ Args: { "p_work_id": string }; Returns: boolean
                           },
"log_impersonation":
{ Args: { "p_target_id": string }; Returns: string
                           },
"mark_booking_paid":
{ Args: { "p_actor_id": string,"p_booking_id": string,"p_commission_cents": number,"p_mode": string,"p_payment_intent_id"?: string,"p_payout_cents": number,"p_service_fee_cents": number }; Returns: undefined
                           },
"mark_family_messages_read":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"mark_mediator_messages_read":
{ Args: { "p_family_id": string }; Returns: undefined
                           },
"mark_notifications_read":
{ Args: { "p_ids"?: (string)[] }; Returns: undefined
                           },
"my_builder_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_crew_member_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_family_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_party_works":
{ Args: Record<PropertyKey, never>; Returns: {
              "builder_name": string,"family_name": string,"last_shared_diary": string,"pending_change_orders": number,"project_id": string,"stale_change_orders": number,"title": string,"work_id": string
            }[]
                           },
"my_plan":
{ Args: Record<PropertyKey, never>; Returns: {
              "active_works": number,"builder_id": string,"crew_count": number,"current_period_end": string,"ends_at": string,"free_max_crew": number,"free_max_works": number,"has_stripe": boolean,"is_pro": boolean,"plan": string,"price_cents": number,"status": string,"trial_days": number,"trial_ends_at": string,"trial_used": boolean
            }[]
                           },
"my_works":
{ Args: Record<PropertyKey, never>; Returns: {
              "active": boolean,"contract_cents": number,"delay_days": number,"deviation_pct": number,"external_project_id": string,"kind": string,"light": string,"municipality": string,"open_entries": number,"pending_change_orders": number,"progress_pct": number,"project_id": string,"received_cents": number,"spent_cents": number,"title": string,"to_receive_cents": number,"today_task": string,"work_id": string,"worst_chapter_key": string,"worst_chapter_pct": number,"writable": boolean
            }[]
                           },
"new_team_code":
{ Args: { "p_name": string }; Returns: string
                           },
"notify":
{ Args: { "p_kind": string,"p_params": Json,"p_url": string,"p_user_id": string }; Returns: undefined
                           },
"notify_builder_managers":
{ Args: { "p_builder_id": string,"p_kind": string,"p_params": Json,"p_url": string }; Returns: undefined
                           },
"offers_for_me":
{ Args: Record<PropertyKey, never>; Returns: {
              "business_id": string,"business_kind": string,"business_name": string,"concelho_id": string,"concelho_name": string,"contract_type": string,"district_name": string,"duration_months": number,"id": string,"impic_kind": string,"impic_number": string,"include_keys": (string)[],"kind": string,"my_response_status": string,"notes": string,"price_mode": string,"price_value_cents": number,"published_at": string,"requirements": Json,"salary_max_cents": number,"salary_min_cents": number,"schedule": string,"start_date": string,"trade_keys": (string)[],"vacancies": number,"verified_at": string
            }[]
                           },
"open_sos_case":
{ Args: { "p_body": string }; Returns: string
                           },
"owns_offer":
{ Args: { "p_offer_id": string }; Returns: boolean
                           },
"owns_quote_request":
{ Args: { "p_request_id": string }; Returns: boolean
                           },
"pay_booking_simulated":
{ Args: { "p_booking_id": string }; Returns: undefined
                           },
"plan_settings":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"pro_subscriptions_summary":
{ Args: Record<PropertyKey, never>; Returns: {
              "mrr_cents": number,"price_cents": number,"pro_active": number,"pro_canceled": number,"pro_past_due": number,"pro_trial": number
            }[]
                           },
"professional_auto_confirms":
{ Args: { "p_professional_id": string }; Returns: boolean
                           },
"queue_email":
{ Args: { "p_params": Json,"p_template": string,"p_user_id": string }; Returns: undefined
                           },
"record_builder_view":
{ Args: { "p_builder_id": string }; Returns: undefined
                           },
"register_push_token":
{ Args: { "p_platform": string,"p_token": string }; Returns: undefined
                           },
"reject_builder":
{ Args: { "p_builder_id": string,"p_reason"?: string }; Returns: undefined
                           },
"remind_stale_change_orders":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"report_booking_problem":
{ Args: { "p_body": string,"p_booking_id": string,"p_type": string }; Returns: string
                           },
"report_builder_review":
{ Args: { "p_reason": string,"p_review_id": string }; Returns: string
                           },
"request_corrections":
{ Args: { "p_assessment": string,"p_checklist": Json,"p_inspection_id": string,"p_photos"?: (string)[] }; Returns: undefined
                           },
"request_inspection":
{ Args: { "p_stage_id": string }; Returns: string
                           },
"resolve_complaint":
{ Args: { "p_complaint_id": string,"p_resolution": string }; Returns: undefined
                           },
"resolve_support_case":
{ Args: { "p_case_id": string }; Returns: undefined
                           },
"response_contact":
{ Args: { "p_response_id": string }; Returns: {
              "email": string,"name": string,"phone": string
            }[]
                           },
"review_stars":
{ Args: { "p_scores": Json }; Returns: number
                           },
"seed_cost_plan":
{ Args: { "p_work_id": string }; Returns: undefined
                           },
"send_change_order":
{ Args: { "p_id": string }; Returns: undefined
                           },
"send_family_message":
{ Args: { "p_body": string }; Returns: string
                           },
"send_mediator_message":
{ Args: { "p_body": string,"p_family_id": string }; Returns: string
                           },
"services_fee_pct":
{ Args: { "p_key": string }; Returns: number
                           },
"set_area_role":
{ Args: { "p_area": string,"p_role": string,"p_user_id": string }; Returns: undefined
                           },
"set_builder_subscription":
{ Args: { "p_actor"?: string,"p_builder_id": string,"p_customer"?: string,"p_ends_at"?: string,"p_period_end"?: string,"p_simulated"?: boolean,"p_status": string,"p_subscription"?: string }; Returns: undefined
                           },
"set_family_task_done":
{ Args: { "p_done": boolean,"p_task_id": string }; Returns: undefined
                           },
"stage_checklist_size":
{ Args: { "p_ord": number }; Returns: number
                           },
"stage_gross_cents":
{ Args: { "p_stage_id": string }; Returns: number
                           },
"submit_build_quote":
{ Args: { "p_lines": Json,"p_request_id": string,"p_weeks": number }; Returns: string
                           },
"submit_eco_offer":
{ Args: { "p_has_checklist": boolean,"p_has_materials": boolean,"p_has_precert": boolean,"p_price_m2_cents": number,"p_solution": string,"p_typologies": string }; Returns: Json
                           },
"verify_builder":
{ Args: { "p_builder_id": string,"p_checks": (string)[] }; Returns: undefined
                           },
"verify_professional":
{ Args: { "p_checks": (string)[],"p_professional_id": string }; Returns: undefined
                           },
"work_actual_by_chapter":
{ Args: { "p_work_id": string }; Returns: {
              "actual_cents": number,"chapter_key": string
            }[]
                           },
"work_admin_stats":
{ Args: Record<PropertyKey, never>; Returns: {
              "active_offers": number,"district": string,"hires": number,"interested": number,"trade": string
            }[]
                           },
"work_answer_contact":
{ Args: { "p_accept": boolean,"p_phone"?: string,"p_response_id": string }; Returns: undefined
                           },
"work_banned_terms":
{ Args: { "p_text": string }; Returns: (string)[]
                           },
"work_budget_vs_actual":
{ Args: { "p_work_id": string }; Returns: {
              "actual_cents": number,"budget_cents": number,"chapter_key": string,"deviation_pct": number
            }[]
                           },
"work_business_builder":
{ Args: { "p_business_id": string }; Returns: string
                           },
"work_business_is_pro":
{ Args: { "p_business_id": string }; Returns: boolean
                           },
"work_confirm_hired":
{ Args: { "p_response_id": string }; Returns: undefined
                           },
"work_daily_digest":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"work_daily_maintenance":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"work_delay_days":
{ Args: { "p_work_id": string }; Returns: number
                           },
"work_delete_my_data":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"work_deviation_pct":
{ Args: { "p_work_id": string }; Returns: number
                           },
"work_express_interest":
{ Args: { "p_offer_id": string }; Returns: string
                           },
"work_handle_report":
{ Args: { "p_report_id": string,"p_upheld": boolean }; Returns: undefined
                           },
"work_iefp_placements":
{ Args: { "p_year": number }; Returns: {
              "company": string,"concelho": string,"contract_type": string,"nipc": string,"start_date": string,"trade": string
            }[]
                           },
"work_invite":
{ Args: { "p_offer_id": string,"p_worker_id": string }; Returns: string
                           },
"work_join_crew":
{ Args: { "p_response_id": string }; Returns: string
                           },
"work_light":
{ Args: { "p_delay_days": number,"p_deviation_pct": number }; Returns: string
                           },
"work_max_offers":
{ Args: { "p_business_id": string }; Returns: number
                           },
"work_money":
{ Args: { "p_work_id": string }; Returns: {
              "contract_cents": number,"received_cents": number,"spent_cents": number,"to_receive_cents": number
            }[]
                           },
"work_money_internal":
{ Args: { "p_work_id": string }; Returns: {
              "contract_cents": number,"received_cents": number,"spent_cents": number,"to_receive_cents": number
            }[]
                           },
"work_my_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"work_my_plan":
{ Args: Record<PropertyKey, never>; Returns: {
              "active_offers": number,"business_id": string,"has_site_management": boolean,"invites_per_day": number,"invites_today": number,"is_pro": boolean,"max_offers": number
            }[]
                           },
"work_my_responses":
{ Args: Record<PropertyKey, never>; Returns: {
              "business_id": string,"business_kind": string,"business_name": string,"business_nif": string,"business_valid": boolean,"concelho_id": string,"concelho_name": string,"contract_type": string,"district_name": string,"duration_months": number,"id": string,"impic_kind": string,"impic_number": string,"include_keys": (string)[],"kind": string,"matches": boolean,"my_contact_shared_at": string,"my_hired_at": string,"my_hired_confirmed_at": string,"my_origin": string,"my_response_at": string,"my_response_id": string,"my_response_status": string,"notes": string,"price_mode": string,"price_value_cents": number,"published_at": string,"requirements": Json,"salary_max_cents": number,"salary_min_cents": number,"schedule": string,"start_date": string,"status": string,"trade_keys": (string)[],"vacancies": number,"verified_at": string
            }[]
                           },
"work_offer_detail":
{ Args: { "p_offer_id": string }; Returns: {
              "business_id": string,"business_kind": string,"business_name": string,"business_nif": string,"business_valid": boolean,"concelho_id": string,"concelho_name": string,"contract_type": string,"district_name": string,"duration_months": number,"id": string,"impic_kind": string,"impic_number": string,"include_keys": (string)[],"kind": string,"matches": boolean,"my_contact_shared_at": string,"my_hired_at": string,"my_hired_confirmed_at": string,"my_origin": string,"my_response_at": string,"my_response_id": string,"my_response_status": string,"notes": string,"price_mode": string,"price_value_cents": number,"published_at": string,"requirements": Json,"salary_max_cents": number,"salary_min_cents": number,"schedule": string,"start_date": string,"status": string,"trade_keys": (string)[],"vacancies": number,"verified_at": string
            }[]
                           },
"work_offer_responses":
{ Args: { "p_offer_id": string }; Returns: {
              "available_from": string,"concelhos": (string)[],"contact_shared_at": string,"created_at": string,"driving_licence": string,"hired_at": string,"hired_confirmed_at": string,"in_crew": boolean,"languages": (string)[],"origin": string,"positive_references": number,"response_id": string,"safety_training": boolean,"short_name": string,"status": string,"trades": Json,"whole_district": string,"worker_id": string
            }[]
                           },
"work_offer_rows":
{ Args: { "p_user": string }; Returns: {
              "business_id": string,"business_kind": string,"business_name": string,"business_nif": string,"business_valid": boolean,"concelho_id": string,"concelho_name": string,"contract_type": string,"district_name": string,"duration_months": number,"id": string,"impic_kind": string,"impic_number": string,"include_keys": (string)[],"kind": string,"matches": boolean,"my_contact_shared_at": string,"my_hired_at": string,"my_hired_confirmed_at": string,"my_origin": string,"my_response_at": string,"my_response_id": string,"my_response_status": string,"notes": string,"price_mode": string,"price_value_cents": number,"published_at": string,"requirements": Json,"salary_max_cents": number,"salary_min_cents": number,"schedule": string,"start_date": string,"status": string,"trade_keys": (string)[],"vacancies": number,"verified_at": string
            }[]
                           },
"work_owned_response":
{ Args: { "p_response_id": string }; Returns: {
              "contact_shared_at": string | null,
"created_at": string,
"hired_at": string | null,
"hired_confirmed_by_worker_at": string | null,
"id": string,
"offer_id": string,
"origin": string,
"status": string,
"updated_at": string,
"worker_user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "job_responses"
        isOneToOne: true
        isSetofReturn: false
      } },
"work_progress_pct":
{ Args: { "p_work_id": string }; Returns: number
                           },
"work_request_contact":
{ Args: { "p_response_id": string }; Returns: undefined
                           },
"work_review_offer":
{ Args: { "p_offer_id": string,"p_publish": boolean,"p_reason"?: string }; Returns: undefined
                           },
"work_save_profile":
{ Args: { "p": Json }; Returns: undefined
                           },
"work_set_outcome":
{ Args: { "p_outcome": string,"p_response_id": string }; Returns: undefined
                           },
"work_set_setting":
{ Args: { "p_key": string,"p_reason": string,"p_value": number }; Returns: undefined
                           },
"work_set_visible":
{ Args: { "p_visible": boolean }; Returns: undefined
                           },
"work_setting_int":
{ Args: { "p_default": number,"p_key": string }; Returns: number
                           },
"work_share_contact":
{ Args: { "p_phone"?: string,"p_response_id": string }; Returns: undefined
                           },
"work_touch":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"work_verify_business":
{ Args: { "p_action": string,"p_business_id": string,"p_checklist"?: Json,"p_note"?: string }; Returns: undefined
                           },
"work_withdraw":
{ Args: { "p_response_id": string }; Returns: undefined
                           },
"workers_for_offer":
{ Args: { "p_offer_id": string }; Returns: {
              "available_from": string,"concelhos": (string)[],"driving_licence": string,"languages": (string)[],"my_response_status": string,"positive_references": number,"safety_training": boolean,"short_name": string,"trades": Json,"whole_district": string,"worker_id": string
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
