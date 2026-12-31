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
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      episode_progress: {
        Row: {
          entry_id: string
          episode_number: number
          id: string
          season_number: number
          watched_at: string
        }
        Insert: {
          entry_id: string
          episode_number: number
          id?: string
          season_number: number
          watched_at?: string
        }
        Update: {
          entry_id?: string
          episode_number?: number
          id?: string
          season_number?: number
          watched_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "episode_progress_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "watch_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      episodes: {
        Row: {
          air_date: string | null
          episode_number: number
          media_id: string
          season_number: number
          title: string
          title_en: string | null
        }
        Insert: {
          air_date?: string | null
          episode_number: number
          media_id: string
          season_number: number
          title: string
          title_en?: string | null
        }
        Update: {
          air_date?: string | null
          episode_number?: number
          media_id?: string
          season_number?: number
          title?: string
          title_en?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "episodes_media_id_season_number_fkey"
            columns: ["media_id", "season_number"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["media_id", "season_number"]
          },
        ]
      }
      friendships: {
        Row: {
          created_at: string
          friend_id: string
          id: string
          status: Database["public"]["Enums"]["friendship_status"]
          user_id: string
        }
        Insert: {
          created_at?: string
          friend_id: string
          id?: string
          status?: Database["public"]["Enums"]["friendship_status"]
          user_id: string
        }
        Update: {
          created_at?: string
          friend_id?: string
          id?: string
          status?: Database["public"]["Enums"]["friendship_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "friendships_friend_id_fkey"
            columns: ["friend_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friendships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      media: {
        Row: {
          backdrop_path: string | null
          created_at: string
          id: string
          media_type: Database["public"]["Enums"]["media_type"]
          original_title: string | null
          overview: string | null
          overview_en: string | null
          poster_path: string | null
          release_date: string | null
          run: Database["public"]["Enums"]["media_run"] | null
          sync_error: string | null
          sync_failed_at: string | null
          synced_at: string | null
          title: string
          title_en: string | null
          tmdb_id: number
        }
        Insert: {
          backdrop_path?: string | null
          created_at?: string
          id?: string
          media_type: Database["public"]["Enums"]["media_type"]
          original_title?: string | null
          overview?: string | null
          overview_en?: string | null
          poster_path?: string | null
          release_date?: string | null
          run?: Database["public"]["Enums"]["media_run"] | null
          sync_error?: string | null
          sync_failed_at?: string | null
          synced_at?: string | null
          title: string
          title_en?: string | null
          tmdb_id: number
        }
        Update: {
          backdrop_path?: string | null
          created_at?: string
          id?: string
          media_type?: Database["public"]["Enums"]["media_type"]
          original_title?: string | null
          overview?: string | null
          overview_en?: string | null
          poster_path?: string | null
          release_date?: string | null
          run?: Database["public"]["Enums"]["media_run"] | null
          sync_error?: string | null
          sync_failed_at?: string | null
          synced_at?: string | null
          title?: string
          title_en?: string | null
          tmdb_id?: number
        }
        Relationships: []
      }
      nas_settings: {
        Row: {
          quality_profile_id: number | null
          root_folder_path: string | null
          service: Database["public"]["Enums"]["arr_service"]
          url: string
          user_id: string
        }
        Insert: {
          quality_profile_id?: number | null
          root_folder_path?: string | null
          service: Database["public"]["Enums"]["arr_service"]
          url: string
          user_id: string
        }
        Update: {
          quality_profile_id?: number | null
          root_folder_path?: string | null
          service?: Database["public"]["Enums"]["arr_service"]
          url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nas_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      nas_webhook_tokens: {
        Row: {
          created_at: string
          token: string
          user_id: string
        }
        Insert: {
          created_at?: string
          token?: string
          user_id: string
        }
        Update: {
          created_at?: string
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nas_webhook_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          activity_visible: boolean
          avatar_url: string | null
          created_at: string
          density_preference: Database["public"]["Enums"]["density_pref"]
          digest_enabled: boolean
          digest_time: string
          downloads_enabled: boolean
          friend_requests_enabled: boolean
          id: string
          language: Database["public"]["Enums"]["app_language"]
          recommendations_enabled: boolean
          theme_preference: Database["public"]["Enums"]["theme_pref"]
          timezone: string
          username: string | null
        }
        Insert: {
          activity_visible?: boolean
          avatar_url?: string | null
          created_at?: string
          density_preference?: Database["public"]["Enums"]["density_pref"]
          digest_enabled?: boolean
          digest_time?: string
          downloads_enabled?: boolean
          friend_requests_enabled?: boolean
          id: string
          language?: Database["public"]["Enums"]["app_language"]
          recommendations_enabled?: boolean
          theme_preference?: Database["public"]["Enums"]["theme_pref"]
          timezone?: string
          username?: string | null
        }
        Update: {
          activity_visible?: boolean
          avatar_url?: string | null
          created_at?: string
          density_preference?: Database["public"]["Enums"]["density_pref"]
          digest_enabled?: boolean
          digest_time?: string
          downloads_enabled?: boolean
          friend_requests_enabled?: boolean
          id?: string
          language?: Database["public"]["Enums"]["app_language"]
          recommendations_enabled?: boolean
          theme_preference?: Database["public"]["Enums"]["theme_pref"]
          timezone?: string
          username?: string | null
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          created_at: string
          id: string
          platform: string | null
          token: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          platform?: string | null
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          platform?: string | null
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendation_inbox: {
        Row: {
          dismissed_at: string | null
          recipient_id: string
          recommendation_id: string
          seen_at: string | null
        }
        Insert: {
          dismissed_at?: string | null
          recipient_id: string
          recommendation_id: string
          seen_at?: string | null
        }
        Update: {
          dismissed_at?: string | null
          recipient_id?: string
          recommendation_id?: string
          seen_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recommendation_inbox_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendation_inbox_recommendation_id_fkey"
            columns: ["recommendation_id"]
            isOneToOne: true
            referencedRelation: "recommendations"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendations: {
        Row: {
          added_at: string | null
          created_at: string
          id: string
          last_nudged_at: string | null
          media_id: string
          message: string | null
          nudge_count: number
          recipient_id: string
          sender_id: string
        }
        Insert: {
          added_at?: string | null
          created_at?: string
          id?: string
          last_nudged_at?: string | null
          media_id: string
          message?: string | null
          nudge_count?: number
          recipient_id: string
          sender_id: string
        }
        Update: {
          added_at?: string | null
          created_at?: string
          id?: string
          last_nudged_at?: string | null
          media_id?: string
          message?: string | null
          nudge_count?: number
          recipient_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recommendations_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "media"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendations_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendations_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      seasons: {
        Row: {
          is_special: boolean | null
          media_id: string
          name: string
          name_en: string | null
          season_number: number
        }
        Insert: {
          is_special?: boolean | null
          media_id: string
          name: string
          name_en?: string | null
          season_number: number
        }
        Update: {
          is_special?: boolean | null
          media_id?: string
          name?: string
          name_en?: string | null
          season_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "seasons_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "media"
            referencedColumns: ["id"]
          },
        ]
      }
      watch_entries: {
        Row: {
          created_at: string
          finished_at: string | null
          id: string
          last_activity_at: string
          media_id: string
          paused: boolean
          rating: number | null
          started_at: string | null
          status: Database["public"]["Enums"]["watch_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          finished_at?: string | null
          id?: string
          last_activity_at?: string
          media_id: string
          paused?: boolean
          rating?: number | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["watch_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          finished_at?: string | null
          id?: string
          last_activity_at?: string
          media_id?: string
          paused?: boolean
          rating?: number | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["watch_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "watch_entries_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "media"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watch_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      watch_entry_notes: {
        Row: {
          entry_id: string
          notes: string | null
        }
        Insert: {
          entry_id: string
          notes?: string | null
        }
        Update: {
          entry_id?: string
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "watch_entry_notes_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: true
            referencedRelation: "watch_entries"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_media_snapshot: {
        Args: { p_snapshot: Json }
        Returns: {
          backdrop_path: string | null
          created_at: string
          id: string
          media_type: Database["public"]["Enums"]["media_type"]
          original_title: string | null
          overview: string | null
          overview_en: string | null
          poster_path: string | null
          release_date: string | null
          run: Database["public"]["Enums"]["media_run"] | null
          sync_error: string | null
          sync_failed_at: string | null
          synced_at: string | null
          title: string
          title_en: string | null
          tmdb_id: number
        }
        SetofOptions: {
          from: "*"
          to: "media"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      blocked_profiles: {
        Args: never
        Returns: {
          avatar_url: string
          blocked_at: string
          id: string
          username: string
        }[]
      }
      complete_analytics_erasures: {
        Args: { p_user_ids: string[] }
        Returns: undefined
      }
      count_catalogue_request: {
        Args: { p_ip: string; p_window_seconds: number }
        Returns: number
      }
      digest_due_users: {
        Args: { after?: string; page_size?: number }
        Returns: {
          user_id: string
        }[]
      }
      digest_items: {
        Args: { p_users: string[] }
        Returns: {
          backdrop_path: string
          date: string
          entry_id: string
          episode_number: number
          episode_title: string
          episode_title_en: string
          kind: Database["public"]["Enums"]["timeline_item_kind"]
          media_id: string
          media_type: Database["public"]["Enums"]["media_type"]
          poster_path: string
          season_number: number
          title: string
          title_en: string
          tmdb_id: number
          user_id: string
        }[]
      }
      due_media: { Args: { p_cadence: string }; Returns: string[] }
      forget_push_tokens: { Args: { tokens: string[] }; Returns: number }
      friends_watching: {
        Args: never
        Returns: {
          id: string
          last_activity_at: string
          media_type: Database["public"]["Enums"]["media_type"]
          poster_path: string
          rating: number
          status: Database["public"]["Enums"]["watch_status"]
          title: string
          title_en: string
          tmdb_id: number
          user_id: string
        }[]
      }
      inactive_users_due_erasure: {
        Args: { p_limit: number }
        Returns: {
          user_id: string
        }[]
      }
      inactive_users_to_warn: {
        Args: { p_limit: number; p_only_emails?: string[] }
        Returns: {
          email: string
          erase_on: string
          language: Database["public"]["Enums"]["app_language"]
          user_id: string
        }[]
      }
      mark_episodes: {
        Args: { p_episodes: Json; p_media_id: string }
        Returns: Json
      }
      push_recipients: {
        Args: {
          kind: Database["public"]["Enums"]["notification_kind"]
          user_ids: string[]
        }
        Returns: {
          language: Database["public"]["Enums"]["app_language"]
          token: string
          user_id: string
        }[]
      }
      queue_analytics_erasure: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      queued_analytics_erasures: {
        Args: { p_limit: number }
        Returns: {
          rejected: boolean
          user_id: string
        }[]
      }
      record_inactivity_warning: {
        Args: { p_erase_on: string; p_user_id: string }
        Returns: undefined
      }
      record_media_sync_failure: {
        Args: {
          p_error: string
          p_media_type: Database["public"]["Enums"]["media_type"]
          p_tmdb_id: number
        }
        Returns: {
          backdrop_path: string | null
          created_at: string
          id: string
          media_type: Database["public"]["Enums"]["media_type"]
          original_title: string | null
          overview: string | null
          overview_en: string | null
          poster_path: string | null
          release_date: string | null
          run: Database["public"]["Enums"]["media_run"] | null
          sync_error: string | null
          sync_failed_at: string | null
          synced_at: string | null
          title: string
          title_en: string | null
          tmdb_id: number
        }
        SetofOptions: {
          from: "*"
          to: "media"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      register_push_token: {
        Args: { p_platform: string; p_token: string }
        Returns: undefined
      }
      reject_analytics_erasures: {
        Args: { p_user_ids: string[] }
        Returns: undefined
      }
      remove_entry: { Args: { p_media_id: string }; Returns: undefined }
      search_profiles: {
        Args: { q: string }
        Returns: {
          avatar_url: string
          id: string
          username: string
        }[]
      }
      send_feedback: {
        Args: {
          p_app: Database["public"]["Enums"]["feedback_app"]
          p_app_env: string
          p_app_version: string
          p_email?: string
          p_kind: Database["public"]["Enums"]["feedback_kind"]
          p_language: Database["public"]["Enums"]["app_language"]
          p_message: string
          p_os: string
          p_os_version: string
          p_screen?: string
          p_wants_reply: boolean
        }
        Returns: undefined
      }
      send_friend_request: {
        Args: { p_friend_id: string }
        Returns: {
          friendship_id: string
          outcome: Database["public"]["Enums"]["friend_request_outcome"]
        }[]
      }
      send_report: {
        Args: {
          p_explanation?: string
          p_reason: Database["public"]["Enums"]["report_reason"]
          p_reported: string
        }
        Returns: undefined
      }
      set_status: {
        Args: {
          p_media_id: string
          p_status: Database["public"]["Enums"]["watch_status"]
        }
        Returns: Json
      }
      timeline_items: {
        Args: never
        Returns: {
          backdrop_path: string
          date: string
          entry_id: string
          episode_number: number
          episode_title: string
          episode_title_en: string
          kind: Database["public"]["Enums"]["timeline_item_kind"]
          media_id: string
          media_type: Database["public"]["Enums"]["media_type"]
          poster_path: string
          season_number: number
          title: string
          title_en: string
          tmdb_id: number
        }[]
      }
      track_media: {
        Args: {
          p_media_id: string
          p_status: Database["public"]["Enums"]["watch_status"]
        }
        Returns: Json
      }
      unmark_episodes: {
        Args: { p_episodes: Json; p_media_id: string }
        Returns: Json
      }
      update_entry: {
        Args: { p_entry_id: string; p_patch: Json }
        Returns: undefined
      }
    }
    Enums: {
      app_language: "fr" | "en"
      arr_service: "radarr" | "sonarr"
      density_pref: "comfortable" | "compact"
      feedback_app: "mobile" | "web"
      feedback_kind: "problem" | "idea"
      friend_request_outcome: "sent" | "accepted"
      friendship_status: "pending" | "accepted"
      media_run: "unreleased" | "running" | "ended" | "canceled"
      media_type: "movie" | "tv"
      notification_kind:
        | "digest"
        | "friend_request"
        | "recommendation"
        | "download"
      report_reason:
        | "harassment"
        | "hateful_or_sexual"
        | "offensive_profile"
        | "impersonation"
        | "spam"
        | "other"
      theme_pref: "system" | "light" | "dark"
      timeline_item_kind: "release" | "premiere" | "episode"
      watch_status: "plan_to_watch" | "watching" | "completed" | "dropped"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
    Enums: {
      app_language: ["fr", "en"],
      arr_service: ["radarr", "sonarr"],
      density_pref: ["comfortable", "compact"],
      feedback_app: ["mobile", "web"],
      feedback_kind: ["problem", "idea"],
      friend_request_outcome: ["sent", "accepted"],
      friendship_status: ["pending", "accepted"],
      media_run: ["unreleased", "running", "ended", "canceled"],
      media_type: ["movie", "tv"],
      notification_kind: [
        "digest",
        "friend_request",
        "recommendation",
        "download",
      ],
      report_reason: [
        "harassment",
        "hateful_or_sexual",
        "offensive_profile",
        "impersonation",
        "spam",
        "other",
      ],
      theme_pref: ["system", "light", "dark"],
      timeline_item_kind: ["release", "premiere", "episode"],
      watch_status: ["plan_to_watch", "watching", "completed", "dropped"],
    },
  },
} as const

