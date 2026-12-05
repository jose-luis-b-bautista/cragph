// GENERATED FILE — do not edit. Regenerate with npm run types on a running local Supabase stack.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "ascents": {
                  Row: {
                    "climbed_on": string,"created_at": string,"id": string,"route_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "climbed_on"?: string,"created_at"?: string,"id"?: string,"route_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "climbed_on"?: string,"created_at"?: string,"id"?: string,"route_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ascents_route_id_fkey"
      columns: ["route_id"]
isOneToOne: false
      referencedRelation: "routes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ascents_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor": string | null,"at": string,"detail": Json | null,"id": number,"target_id": string | null,"target_table": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor"?: string | null,"at"?: string,"detail"?: Json | null,"id"?: never,"target_id"?: string | null,"target_table": string
                  }
                  Update: {
                    "action"?: string,"actor"?: string | null,"at"?: string,"detail"?: Json | null,"id"?: never,"target_id"?: string | null,"target_table"?: string
                  }
                  Relationships: [
                    
                  ]
                },"crag_verifications": {
                  Row: {
                    "crag_id": string,"created_at": string,"id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "crag_id": string,"created_at"?: string,"id"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "crag_id"?: string,"created_at"?: string,"id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "crag_verifications_crag_id_fkey"
      columns: ["crag_id"]
isOneToOne: false
      referencedRelation: "crag_summary"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "crag_verifications_crag_id_fkey"
      columns: ["crag_id"]
isOneToOne: false
      referencedRelation: "crags"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "crag_verifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"crags": {
                  Row: {
                    "access_notes": string | null,"archived_at": string | null,"created_at": string,"created_by": string | null,"fees_info": string | null,"gps_base": string | null,"gps_parking": string | null,"grade_range": string | null,"guide_info": string | null,"id": string,"last_verified_at": string,"name": string,"province": string,"region": string,"slug": string,"status": Database["public"]['Enums']["crag_status"],"updated_at": string,"updated_by": string | null,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "access_notes"?: string | null,"archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"fees_info"?: string | null,"gps_base"?: string | null,"gps_parking"?: string | null,"grade_range"?: string | null,"guide_info"?: string | null,"id"?: string,"last_verified_at"?: string,"name": string,"province": string,"region": string,"slug": string,"status"?: Database["public"]['Enums']["crag_status"],"updated_at"?: string,"updated_by"?: string | null,"verified_by"?: string | null
                  }
                  Update: {
                    "access_notes"?: string | null,"archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"fees_info"?: string | null,"gps_base"?: string | null,"gps_parking"?: string | null,"grade_range"?: string | null,"guide_info"?: string | null,"id"?: string,"last_verified_at"?: string,"name"?: string,"province"?: string,"region"?: string,"slug"?: string,"status"?: Database["public"]['Enums']["crag_status"],"updated_at"?: string,"updated_by"?: string | null,"verified_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "crags_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "crags_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "crags_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string,"id": string,"is_admin": boolean,"role": Database["public"]['Enums']["user_role"],"updated_at": string,"username": string | null,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string,"id": string,"is_admin"?: never,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string,"username"?: string | null,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"is_admin"?: never,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string,"username"?: string | null,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    
                  ]
                },"reports": {
                  Row: {
                    "crag_id": string,"created_at": string,"id": string,"is_resolved": boolean,"message": string,"resolved_at": string | null,"resolved_by": string | null,"route_id": string | null,"type": Database["public"]['Enums']["report_type"],"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "crag_id": string,"created_at"?: string,"id"?: string,"is_resolved"?: boolean,"message": string,"resolved_at"?: string | null,"resolved_by"?: string | null,"route_id"?: string | null,"type": Database["public"]['Enums']["report_type"],"user_id"?: string | null
                  }
                  Update: {
                    "crag_id"?: string,"created_at"?: string,"id"?: string,"is_resolved"?: boolean,"message"?: string,"resolved_at"?: string | null,"resolved_by"?: string | null,"route_id"?: string | null,"type"?: Database["public"]['Enums']["report_type"],"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_crag_id_fkey"
      columns: ["crag_id"]
isOneToOne: false
      referencedRelation: "crag_summary"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_crag_id_fkey"
      columns: ["crag_id"]
isOneToOne: false
      referencedRelation: "crags"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_route_id_fkey"
      columns: ["route_id"]
isOneToOne: false
      referencedRelation: "routes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"routes": {
                  Row: {
                    "anchor_type": string | null,"bolt_material": string | null,"created_at": string,"created_by": string | null,"description": string | null,"draws_count": number | null,"fa_info": string | null,"grade_french": string | null,"grade_yds": string | null,"height_m": number | null,"id": string,"name": string,"order_index": number,"sector_id": string,"style": Database["public"]['Enums']["route_style"] | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "anchor_type"?: string | null,"bolt_material"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"draws_count"?: number | null,"fa_info"?: string | null,"grade_french"?: string | null,"grade_yds"?: string | null,"height_m"?: number | null,"id"?: string,"name": string,"order_index"?: number,"sector_id": string,"style"?: Database["public"]['Enums']["route_style"] | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "anchor_type"?: string | null,"bolt_material"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"draws_count"?: number | null,"fa_info"?: string | null,"grade_french"?: string | null,"grade_yds"?: string | null,"height_m"?: number | null,"id"?: string,"name"?: string,"order_index"?: number,"sector_id"?: string,"style"?: Database["public"]['Enums']["route_style"] | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "routes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "routes_sector_id_fkey"
      columns: ["sector_id"]
isOneToOne: false
      referencedRelation: "sectors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "routes_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"sectors": {
                  Row: {
                    "approach_minutes": number | null,"approach_notes": string | null,"aspect": string | null,"crag_id": string,"created_at": string,"created_by": string | null,"id": string,"max_height_m": number | null,"name": string,"notes": string | null,"order_index": number,"rain_behavior": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "approach_minutes"?: number | null,"approach_notes"?: string | null,"aspect"?: string | null,"crag_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"max_height_m"?: number | null,"name": string,"notes"?: string | null,"order_index"?: number,"rain_behavior"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "approach_minutes"?: number | null,"approach_notes"?: string | null,"aspect"?: string | null,"crag_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"max_height_m"?: number | null,"name"?: string,"notes"?: string | null,"order_index"?: number,"rain_behavior"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "sectors_crag_id_fkey"
      columns: ["crag_id"]
isOneToOne: false
      referencedRelation: "crag_summary"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sectors_crag_id_fkey"
      columns: ["crag_id"]
isOneToOne: false
      referencedRelation: "crags"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sectors_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sectors_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "crag_alerts": {
                  Row: {
                    "crag_id": string,"created_at": string,"id": string,"route_id": string | null,"type": Database["public"]['Enums']["report_type"]
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "reports_crag_id_fkey"
      columns: ["crag_id"]
isOneToOne: false
      referencedRelation: "crag_summary"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_crag_id_fkey"
      columns: ["crag_id"]
isOneToOne: false
      referencedRelation: "crags"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_route_id_fkey"
      columns: ["route_id"]
isOneToOne: false
      referencedRelation: "routes"
      referencedColumns: ["id"]
    }
                  ]
                },"crag_summary": {
                  Row: {
                    "grade_range": string | null,"id": string,"last_verified_at": string,"name": string,"province": string,"region": string,"route_count": number | null,"sector_count": number | null,"slug": string,"status": Database["public"]['Enums']["crag_status"],"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "grade_range"?: string | null,"id"?: string | null,"last_verified_at"?: string | null,"name"?: string | null,"province"?: string | null,"region"?: string | null,"route_count"?: never,"sector_count"?: never,"slug"?: string | null,"status"?: Database["public"]['Enums']["crag_status"] | null,"verified_by"?: string | null
                         }
                        Update: {
                           "grade_range"?: string | null,"id"?: string | null,"last_verified_at"?: string | null,"name"?: string | null,"province"?: string | null,"region"?: string | null,"route_count"?: never,"sector_count"?: never,"slug"?: string | null,"status"?: Database["public"]['Enums']["crag_status"] | null,"verified_by"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "crags_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"route_ascent_counts": {
                  Row: {
                    "ascent_count": number | null,"route_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "ascents_route_id_fkey"
      columns: ["route_id"]
isOneToOne: false
      referencedRelation: "routes"
      referencedColumns: ["id"]
    }
                  ]
                },"sector_ascents_monthly": {
                  Row: {
                    "ascent_count": number | null,"month": string | null,"sector_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "routes_sector_id_fkey"
      columns: ["sector_id"]
isOneToOne: false
      referencedRelation: "sectors"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"resolve_report":
{ Args: { "p_report": string,"p_resolved": boolean }; Returns: undefined
                           },
"set_role":
{ Args: { "p_role": Database["public"]['Enums']["user_role"],"p_user": string }; Returns: undefined
                           },
"shared_profile":
{ Args: { "p_username": string }; Returns: Json
                           },
"verify_crag":
{ Args: { "p_slug": string }; Returns: string
                           }
          }
          Enums: {
            "crag_status": "open"|"guide_required"|"closed"|"wet","report_type": "bad_bolt"|"access_change"|"beta_fix","route_style": "sport"|"boulder"|"trad"|"dws"|"top_rope","user_role": "climber"|"admin"|"steward","visibility": "public"|"private"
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
  "public": {
          Enums: {
            "crag_status": ["open", "guide_required", "closed", "wet"],"report_type": ["bad_bolt", "access_change", "beta_fix"],"route_style": ["sport", "boulder", "trad", "dws", "top_rope"],"user_role": ["climber", "admin", "steward"]
          }
        }
} as const
