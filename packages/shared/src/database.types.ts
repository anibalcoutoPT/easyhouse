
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
                    "admin_message": string | null,"area": string,"created_at": string,"data": NonNullable<Json>,"decided_at": string | null,"decided_by": string | null,"id": string,"reject_reason": string | null,"requested_role": string,"requested_type": string,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_message"?: string | null,"area": string,"created_at"?: string,"data"?: NonNullable<Json>,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"reject_reason"?: string | null,"requested_role": string,"requested_type": string,"status"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "admin_message"?: string | null,"area"?: string,"created_at"?: string,"data"?: NonNullable<Json>,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"reject_reason"?: string | null,"requested_role"?: string,"requested_type"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string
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
                },"complaints": {
                  Row: {
                    "body": string,"booking_id": string,"client_id": string,"created_at": string,"id": string,"resolution": string | null,"status": string,"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"booking_id": string,"client_id": string,"created_at"?: string,"id"?: string,"resolution"?: string | null,"status"?: string,"type": string,"updated_at"?: string
                  }
                  Update: {
                    "body"?: string,"booking_id"?: string,"client_id"?: string,"created_at"?: string,"id"?: string,"resolution"?: string | null,"status"?: string,"type"?: string,"updated_at"?: string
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
            "booking_transition":
{ Args: { "p_booking_id": string,"p_to": string }; Returns: undefined
                           },
"choose_proposal":
{ Args: { "p_proposal_id": string }; Returns: string
                           },
"create_booking":
{ Args: { "p_description"?: string,"p_kind": string,"p_photos"?: (string)[],"p_professional_id": string,"p_service_key"?: string,"p_slot_id"?: string,"p_urgency_key"?: string }; Returns: string
                           },
"create_quote_request":
{ Args: { "p_category_key": string,"p_description": string,"p_title": string }; Returns: Json
                           },
"current_actor":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"has_role":
{ Args: { "p_area": string,"p_roles": (string)[] }; Returns: boolean
                           },
"is_area_admin":
{ Args: { "p_area": string }; Returns: boolean
                           },
"is_professional_member":
{ Args: { "p_professional_id": string }; Returns: boolean
                           },
"is_quote_target":
{ Args: { "p_request_id": string }; Returns: boolean
                           },
"is_superadmin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"mark_booking_paid":
{ Args: { "p_actor_id": string,"p_booking_id": string,"p_commission_cents": number,"p_mode": string,"p_payment_intent_id"?: string,"p_payout_cents": number,"p_service_fee_cents": number }; Returns: undefined
                           },
"owns_quote_request":
{ Args: { "p_request_id": string }; Returns: boolean
                           },
"professional_auto_confirms":
{ Args: { "p_professional_id": string }; Returns: boolean
                           },
"report_booking_problem":
{ Args: { "p_body": string,"p_booking_id": string,"p_type": string }; Returns: string
                           },
"services_fee_pct":
{ Args: { "p_key": string }; Returns: number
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
