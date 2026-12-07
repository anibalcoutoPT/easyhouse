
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
                    "energy_class": string,"key": string,"kwh_m2_year": number,"months": number,"price_m2_cents": number,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "energy_class": string,"key": string,"kwh_m2_year": number,"months": number,"price_m2_cents": number,"sort"?: number
                  }
                  Update: {
                    "energy_class"?: string,"key"?: string,"kwh_m2_year"?: number,"months"?: number,"price_m2_cents"?: number,"sort"?: number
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
                    "author_id": string | null,"author_label": string | null,"body": string | null,"builder_id": string,"communication": number,"created_at": string,"family_id": string | null,"id": string,"price": number,"quality": number,"quote_request_id": string | null,"reply": string | null,"schedule": number,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"author_label"?: string | null,"body"?: string | null,"builder_id": string,"communication": number,"created_at"?: string,"family_id"?: string | null,"id"?: string,"price": number,"quality": number,"quote_request_id"?: string | null,"reply"?: string | null,"schedule": number,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string | null,"author_label"?: string | null,"body"?: string | null,"builder_id"?: string,"communication"?: number,"created_at"?: string,"family_id"?: string | null,"id"?: string,"price"?: number,"quality"?: number,"quote_request_id"?: string | null,"reply"?: string | null,"schedule"?: number,"status"?: string,"updated_at"?: string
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
                },"builders": {
                  Row: {
                    "availability_updated_at": string,"code": string | null,"created_at": string,"district": string,"hourly_rate_cents": number,"id": string,"is_certified_guaranteed": boolean,"is_eco": boolean,"municipality": string,"next_start_date": string | null,"nif": string | null,"ongoing_works": number,"price_max_m2_cents": number,"price_min_m2_cents": number,"profile_views": number,"rating": number,"rejection_reason": string | null,"reliability_score": number,"response_rate_pct": number,"reviews_count": number,"solutions": (string)[],"status": string,"team_size": number,"trading_name": string,"updated_at": string,"verification_checks": (string)[],"verification_requested_at": string,"verified_at": string | null,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "availability_updated_at"?: string,"code"?: string | null,"created_at"?: string,"district": string,"hourly_rate_cents"?: number,"id"?: string,"is_certified_guaranteed"?: boolean,"is_eco"?: boolean,"municipality": string,"next_start_date"?: string | null,"nif"?: string | null,"ongoing_works"?: number,"price_max_m2_cents": number,"price_min_m2_cents": number,"profile_views"?: number,"rating"?: number,"rejection_reason"?: string | null,"reliability_score"?: number,"response_rate_pct"?: number,"reviews_count"?: number,"solutions"?: (string)[],"status"?: string,"team_size"?: number,"trading_name": string,"updated_at"?: string,"verification_checks"?: (string)[],"verification_requested_at"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Update: {
                    "availability_updated_at"?: string,"code"?: string | null,"created_at"?: string,"district"?: string,"hourly_rate_cents"?: number,"id"?: string,"is_certified_guaranteed"?: boolean,"is_eco"?: boolean,"municipality"?: string,"next_start_date"?: string | null,"nif"?: string | null,"ongoing_works"?: number,"price_max_m2_cents"?: number,"price_min_m2_cents"?: number,"profile_views"?: number,"rating"?: number,"rejection_reason"?: string | null,"reliability_score"?: number,"response_rate_pct"?: number,"reviews_count"?: number,"solutions"?: (string)[],"status"?: string,"team_size"?: number,"trading_name"?: string,"updated_at"?: string,"verification_checks"?: (string)[],"verification_requested_at"?: string,"verified_at"?: string | null,"verified_by"?: string | null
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
                    "assessment": string | null,"checklist": NonNullable<Json>,"created_at": string,"decided_at": string | null,"id": string,"inspector_id": string | null,"photos": (string)[],"project_id": string,"requested_at": string,"requested_by": string | null,"stage_id": string,"status": string,"updated_at": string,"visit_due_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assessment"?: string | null,"checklist"?: NonNullable<Json>,"created_at"?: string,"decided_at"?: string | null,"id"?: string,"inspector_id"?: string | null,"photos"?: (string)[],"project_id": string,"requested_at"?: string,"requested_by"?: string | null,"stage_id": string,"status"?: string,"updated_at"?: string,"visit_due_at": string
                  }
                  Update: {
                    "assessment"?: string | null,"checklist"?: NonNullable<Json>,"created_at"?: string,"decided_at"?: string | null,"id"?: string,"inspector_id"?: string | null,"photos"?: (string)[],"project_id"?: string,"requested_at"?: string,"requested_by"?: string | null,"stage_id"?: string,"status"?: string,"updated_at"?: string,"visit_due_at"?: string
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
                    "id": string,"name_key": string,"ord": number,"pct": number,"project_id": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name_key": string,"ord": number,"pct": number,"project_id": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "id"?: string,"name_key"?: string,"ord"?: number,"pct"?: number,"project_id"?: string,"status"?: string,"updated_at"?: string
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
                    "builder_id": string,"contract_value_cents": number,"created_at": string,"district": string,"escrow_ref": string | null,"family_id": string,"guarantee_policy_ref": string | null,"id": string,"inspector_id": string | null,"mediation_fee_pct": number,"municipality": string,"success_fee_pct": number,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "builder_id": string,"contract_value_cents": number,"created_at"?: string,"district": string,"escrow_ref"?: string | null,"family_id": string,"guarantee_policy_ref"?: string | null,"id"?: string,"inspector_id"?: string | null,"mediation_fee_pct": number,"municipality": string,"success_fee_pct": number,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "builder_id"?: string,"contract_value_cents"?: number,"created_at"?: string,"district"?: string,"escrow_ref"?: string | null,"family_id"?: string,"guarantee_policy_ref"?: string | null,"id"?: string,"inspector_id"?: string | null,"mediation_fee_pct"?: number,"municipality"?: string,"success_fee_pct"?: number,"title"?: string,"updated_at"?: string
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
                    "key": string,"share": number,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"share": number,"sort": number
                  }
                  Update: {
                    "key"?: string,"share"?: number,"sort"?: number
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
                    "category_key": string,"key": string,"room_key": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "category_key": string,"key": string,"room_key": string,"sort": number
                  }
                  Update: {
                    "category_key"?: string,"key"?: string,"room_key"?: string,"sort"?: number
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
                    "category_key": string,"key": string,"ref_price_cents": number,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "category_key": string,"key": string,"ref_price_cents": number,"sort": number
                  }
                  Update: {
                    "category_key"?: string,"key"?: string,"ref_price_cents"?: number,"sort"?: number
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
                    "author_label": string | null,"body": string,"booking_id": string | null,"cleanliness": number,"client_id": string | null,"created_at": string,"fair_price": number,"id": string,"professional_id": string,"punctuality": number,"quality": number,"reply": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_label"?: string | null,"body"?: string,"booking_id"?: string | null,"cleanliness": number,"client_id"?: string | null,"created_at"?: string,"fair_price": number,"id"?: string,"professional_id": string,"punctuality": number,"quality": number,"reply"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "author_label"?: string | null,"body"?: string,"booking_id"?: string | null,"cleanliness"?: number,"client_id"?: string | null,"created_at"?: string,"fair_price"?: number,"id"?: string,"professional_id"?: string,"punctuality"?: number,"quality"?: number,"reply"?: string | null,"status"?: string,"updated_at"?: string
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
                },"urgency_types": {
                  Row: {
                    "category_key": string,"key": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "category_key": string,"key": string,"sort": number
                  }
                  Update: {
                    "category_key"?: string,"key"?: string,"sort"?: number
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
                }
          }
          Views: {
            [_ in never]: never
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
"create_family_task":
{ Args: { "p_due": string,"p_family_id": string,"p_owner": string,"p_title": string }; Returns: string
                           },
"create_quote_request":
{ Args: { "p_category_key": string,"p_description": string,"p_title": string }; Returns: Json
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
"inspection_reports":
{ Args: { "p_project_id"?: string }; Returns: {
              "assessment": string,"decided_at": string,"id": string,"inspector_name": string,"photos": (string)[],"project_id": string,"stage_key": string,"stage_ord": number,"status": string
            }[]
                           },
"is_area_admin":
{ Args: { "p_area": string }; Returns: boolean
                           },
"is_builder_member":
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
"is_quote_target":
{ Args: { "p_request_id": string }; Returns: boolean
                           },
"is_superadmin":
{ Args: Record<PropertyKey, never>; Returns: boolean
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
"my_builder_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_family_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"open_sos_case":
{ Args: { "p_body": string }; Returns: string
                           },
"owns_quote_request":
{ Args: { "p_request_id": string }; Returns: boolean
                           },
"pay_booking_simulated":
{ Args: { "p_booking_id": string }; Returns: undefined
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
"set_family_task_done":
{ Args: { "p_done": boolean,"p_task_id": string }; Returns: undefined
                           },
"stage_checklist_size":
{ Args: { "p_ord": number }; Returns: number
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
