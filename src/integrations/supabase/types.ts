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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          actor_name: string
          created_at: string
          employee_id: string | null
          entity: string | null
          id: number
          new_value: Json | null
          previous_value: Json | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_name?: string
          created_at?: string
          employee_id?: string | null
          entity?: string | null
          id?: never
          new_value?: Json | null
          previous_value?: Json | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_name?: string
          created_at?: string
          employee_id?: string | null
          entity?: string | null
          id?: never
          new_value?: Json | null
          previous_value?: Json | null
        }
        Relationships: []
      }
      bia_assessments: {
        Row: {
          bcms_reviewed_at: string | null
          bcms_reviewed_by: string | null
          bcms_reviewed_by_name: string | null
          bia_code: string
          comments: string
          created_at: string
          created_by: string
          created_by_name: string
          criticality: string | null
          customer_impact: number | null
          final_approved_at: string | null
          final_approved_by: string | null
          final_approved_by_name: string | null
          financial_impact: number | null
          fy: string
          id: string
          justification: string
          operational_impact: number | null
          process_id: string
          regulatory_impact: number | null
          reputational_impact: number | null
          review_due_date: string | null
          status: Database["public"]["Enums"]["bia_status"]
          submitted_at: string | null
          submitted_by: string | null
          submitted_by_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bcms_reviewed_at?: string | null
          bcms_reviewed_by?: string | null
          bcms_reviewed_by_name?: string | null
          bia_code: string
          comments?: string
          created_at?: string
          created_by: string
          created_by_name?: string
          criticality?: never
          customer_impact?: number | null
          final_approved_at?: string | null
          final_approved_by?: string | null
          final_approved_by_name?: string | null
          financial_impact?: number | null
          fy: string
          id?: string
          justification?: string
          operational_impact?: number | null
          process_id: string
          regulatory_impact?: number | null
          reputational_impact?: number | null
          review_due_date?: string | null
          status?: Database["public"]["Enums"]["bia_status"]
          submitted_at?: string | null
          submitted_by?: string | null
          submitted_by_name?: string | null
          updated_at?: string
        }
        Update: {
          bcms_reviewed_at?: string | null
          bcms_reviewed_by?: string | null
          bcms_reviewed_by_name?: string | null
          bia_code?: string
          comments?: string
          created_at?: string
          created_by?: string
          created_by_name?: string
          criticality?: never
          customer_impact?: number | null
          final_approved_at?: string | null
          final_approved_by?: string | null
          final_approved_by_name?: string | null
          financial_impact?: number | null
          fy?: string
          id?: string
          justification?: string
          operational_impact?: number | null
          process_id?: string
          regulatory_impact?: number | null
          reputational_impact?: number | null
          review_due_date?: string | null
          status?: Database["public"]["Enums"]["bia_status"]
          submitted_at?: string | null
          submitted_by?: string | null
          submitted_by_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bia_assessments_process_id_fkey"
            columns: ["process_id"]
            isOneToOne: false
            referencedRelation: "processes"
            referencedColumns: ["id"]
          },
        ]
      }
      bia_workflow_history: {
        Row: {
          action: string
          actor_id: string | null
          actor_name: string
          actor_role: string | null
          assessment_id: string
          assessment_snapshot: Json | null
          comment: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["bia_status"] | null
          id: string
          to_status: Database["public"]["Enums"]["bia_status"] | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_name?: string
          actor_role?: string | null
          assessment_id: string
          assessment_snapshot?: Json | null
          comment?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["bia_status"] | null
          id?: string
          to_status?: Database["public"]["Enums"]["bia_status"] | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_name?: string
          actor_role?: string | null
          assessment_id?: string
          assessment_snapshot?: Json | null
          comment?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["bia_status"] | null
          id?: string
          to_status?: Database["public"]["Enums"]["bia_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "bia_workflow_history_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "bia_assessments"
            referencedColumns: ["id"]
          },
        ]
      }
      coordinator_scopes: {
        Row: {
          department_id: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          department_id?: string | null
          id?: string
          user_id: string
        }
        Update: {
          department_id?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coordinator_scopes_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coordinator_scopes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      department_heads: {
        Row: {
          department_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          department_id: string
          user_id: string
        }
        Update: {
          department_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "department_heads_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "department_heads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          assessment_id: string | null
          created_at: string
          id: string
          read_at: string | null
          required_action: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assessment_id?: string | null
          created_at?: string
          id?: string
          read_at?: string | null
          required_action?: string | null
          title: string
          user_id: string
        }
        Update: {
          assessment_id?: string | null
          created_at?: string
          id?: string
          read_at?: string | null
          required_action?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "bia_assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      process_owners: {
        Row: {
          process_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          process_id: string
          user_id: string
        }
        Update: {
          process_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "process_owners_process_id_fkey"
            columns: ["process_id"]
            isOneToOne: false
            referencedRelation: "processes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "process_owners_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      processes: {
        Row: {
          active: boolean
          code: string
          created_at: string
          department_id: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          department_id: string
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          department_id?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "processes_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          department_id: string | null
          designation: string | null
          email: string
          employee_id: string | null
          full_name: string
          id: string
          last_login_at: string | null
          reporting_manager: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          department_id?: string | null
          designation?: string | null
          email?: string
          employee_id?: string | null
          full_name?: string
          id: string
          last_login_at?: string | null
          reporting_manager?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          department_id?: string | null
          designation?: string | null
          email?: string
          employee_id?: string | null
          full_name?: string
          id?: string
          last_login_at?: string | null
          reporting_manager?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          allowed: boolean
          permission: Database["public"]["Enums"]["app_permission"]
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          allowed?: boolean
          permission: Database["public"]["Enums"]["app_permission"]
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          allowed?: boolean
          permission?: Database["public"]["Enums"]["app_permission"]
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _audit: {
        Args: { _action: string; _entity: string; _new: Json; _prev: Json }
        Returns: undefined
      }
      _classify: {
        Args: { a: number; b: number; c: number; d: number; e: number }
        Returns: string
      }
      _notify_group: {
        Args: {
          _assessment: string
          _audience: string
          _required: string
          _title: string
        }
        Returns: undefined
      }
      _transition: {
        Args: {
          _action: string
          _comment: string
          _id: string
          _role: string
          _to: Database["public"]["Enums"]["bia_status"]
        }
        Returns: undefined
      }
      _user_snapshot: { Args: { _uid: string }; Returns: Json }
      add_comment: {
        Args: { _comment: string; _id: string }
        Returns: undefined
      }
      admin_exists: { Args: Record<PropertyKey, never>; Returns: boolean }
      admin_save_department: {
        Args: { _active: boolean; _id: string; _name: string }
        Returns: string
      }
      admin_save_process: {
        Args: {
          _active: boolean
          _code: string
          _department_id: string
          _id: string
          _name: string
        }
        Returns: string
      }
      admin_save_user: {
        Args: {
          _coord_department_ids: string[]
          _coord_org_wide: boolean
          _department_id: string
          _designation: string
          _employee_id: string
          _full_name: string
          _head_department_ids: string[]
          _is_new?: boolean
          _process_ids: string[]
          _reporting_manager: string
          _roles: Database["public"]["Enums"]["app_role"][]
          _status: string
          _user_id: string
        }
        Returns: undefined
      }
      admin_set_permission: {
        Args: {
          _allowed: boolean
          _permission: Database["public"]["Enums"]["app_permission"]
          _role: Database["public"]["Enums"]["app_role"]
        }
        Returns: undefined
      }
      bcms_decide: {
        Args: { _comment?: string; _decision: string; _id: string }
        Returns: undefined
      }
      can_attach_bia: { Args: { _id: string }; Returns: boolean }
      can_read_bia_attachment: { Args: { _path: string }; Returns: boolean }
      can_write_bia_attachment: { Args: { _path: string }; Returns: boolean }
      has_permission: {
        Args: {
          _perm: Database["public"]["Enums"]["app_permission"]
          _uid: string
        }
        Returns: boolean
      }
      has_role: {
        Args: { _role: Database["public"]["Enums"]["app_role"]; _uid: string }
        Returns: boolean
      }
      head_decide: {
        Args: { _comment?: string; _decision: string; _id: string }
        Returns: undefined
      }
      is_active_user: { Args: { _uid: string }; Returns: boolean }
      is_coordinator_for: {
        Args: { _dept: string; _uid: string }
        Returns: boolean
      }
      is_department_head: {
        Args: { _dept: string; _uid: string }
        Returns: boolean
      }
      is_process_owner: {
        Args: { _process: string; _uid: string }
        Returns: boolean
      }
      log_attachment_event: {
        Args: { _action: string; _id: string; _name: string }
        Returns: undefined
      }
      log_event: {
        Args: { _action: string; _detail?: string }
        Returns: undefined
      }
      mark_notifications_read: { Args: { _ids?: string[] }; Returns: undefined }
      my_access: { Args: Record<PropertyKey, never>; Returns: Json }
      my_review_reminders: { Args: Record<PropertyKey, never>; Returns: Json }
      request_revision: {
        Args: { _comment: string; _id: string }
        Returns: undefined
      }
      save_assessment: {
        Args: {
          _comments: string
          _customer: number
          _financial: number
          _fy: string
          _justification: string
          _operational: number
          _process_id: string
          _regulatory: number
          _reputational: number
        }
        Returns: string
      }
      set_bia_review_due_date: {
        Args: { _date: string; _id: string }
        Returns: undefined
      }
      start_review: { Args: { _id: string }; Returns: undefined }
      submit_assessment: {
        Args: { _comment?: string; _id: string }
        Returns: undefined
      }
      visible_process_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
    }
    Enums: {
      app_permission:
        | "view"
        | "create"
        | "edit"
        | "submit"
        | "review"
        | "return"
        | "approve"
        | "final_approve"
        | "download"
        | "history"
      app_role:
        | "process_owner"
        | "bcms_coordinator"
        | "department_head"
        | "system_admin"
      bia_status:
        | "draft"
        | "submitted"
        | "under_review"
        | "returned_to_owner"
        | "resubmitted"
        | "bcms_approved"
        | "pending_head_approval"
        | "returned_by_head"
        | "final_approved"
        | "rejected"
        | "revision_required"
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
    Enums: {
      app_permission: [
        "view",
        "create",
        "edit",
        "submit",
        "review",
        "return",
        "approve",
        "final_approve",
        "download",
        "history",
      ],
      app_role: [
        "process_owner",
        "bcms_coordinator",
        "department_head",
        "system_admin",
      ],
      bia_status: [
        "draft",
        "submitted",
        "under_review",
        "returned_to_owner",
        "resubmitted",
        "bcms_approved",
        "pending_head_approval",
        "returned_by_head",
        "final_approved",
        "rejected",
        "revision_required",
      ],
    },
  },
} as const
