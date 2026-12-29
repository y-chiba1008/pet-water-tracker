export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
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
      bowl_records: {
        Row: {
          bowl_id: string
          created_at: string
          end_amount_ml: number | null
          end_recorded_by: string | null
          end_time: string | null
          id: string
          start_amount_ml: number
          start_recorded_by: string
          start_time: string
          updated_at: string
        }
        Insert: {
          bowl_id: string
          created_at?: string
          end_amount_ml?: number | null
          end_recorded_by?: string | null
          end_time?: string | null
          id?: string
          start_amount_ml: number
          start_recorded_by?: string
          start_time: string
          updated_at?: string
        }
        Update: {
          bowl_id?: string
          created_at?: string
          end_amount_ml?: number | null
          end_recorded_by?: string | null
          end_time?: string | null
          id?: string
          start_amount_ml?: number
          start_recorded_by?: string
          start_time?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bowl_records_bowl_id_fkey"
            columns: ["bowl_id"]
            isOneToOne: false
            referencedRelation: "bowls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bowl_records_end_recorded_by_fkey"
            columns: ["end_recorded_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bowl_records_start_recorded_by_fkey"
            columns: ["start_recorded_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      bowls: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: []
      }
      individual_record_presets: {
        Row: {
          amount_ml: number
          created_at: string
          id: string
          name: string
        }
        Insert: {
          amount_ml: number
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          amount_ml?: number
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      individual_records: {
        Row: {
          amount_ml: number
          created_at: string
          id: string
          recorded_at: string
          recorded_by: string
        }
        Insert: {
          amount_ml: number
          created_at?: string
          id?: string
          recorded_at: string
          recorded_by?: string
        }
        Update: {
          amount_ml?: number
          created_at?: string
          id?: string
          recorded_at?: string
          recorded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "individual_records_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          created_at: string
          display_name: string | null
          email: string
          id: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          email: string
          id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string
          id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      complete_cycle_and_start_next: {
        Args: {
          p_active_record_id: string
          p_end_amount_ml: number
          p_end_time: string
          p_expected_updated_at?: string
          p_start_amount_ml: number
          p_start_time: string
        }
        Returns: {
          bowl_id: string
          created_at: string
          end_amount_ml: number | null
          end_recorded_by: string | null
          end_time: string | null
          id: string
          start_amount_ml: number
          start_recorded_by: string
          start_time: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "bowl_records"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reopen_bowl_record: {
        Args: { p_expected_updated_at: string; p_id: string }
        Returns: {
          bowl_id: string
          created_at: string
          end_amount_ml: number | null
          end_recorded_by: string | null
          end_time: string | null
          id: string
          start_amount_ml: number
          start_recorded_by: string
          start_time: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "bowl_records"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      undo_bowl_exchange: {
        Args: { p_active_record_id: string; p_expected_updated_at: string }
        Returns: {
          bowl_id: string
          created_at: string
          end_amount_ml: number | null
          end_recorded_by: string | null
          end_time: string | null
          id: string
          start_amount_ml: number
          start_recorded_by: string
          start_time: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "bowl_records"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_bowl_record: {
        Args: {
          p_end_amount_ml?: number
          p_end_time?: string
          p_expected_updated_at: string
          p_id: string
          p_start_amount_ml?: number
          p_start_time?: string
        }
        Returns: {
          bowl_id: string
          created_at: string
          end_amount_ml: number | null
          end_recorded_by: string | null
          end_time: string | null
          id: string
          start_amount_ml: number
          start_recorded_by: string
          start_time: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "bowl_records"
          isOneToOne: true
          isSetofReturn: false
        }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const

