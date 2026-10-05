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
  lol: {
    Tables: {
      challengers: {
        Row: {
          game_name: string | null
          last_updated: string | null
          league_points: number
          puuid: string
          region: string
          tag_line: string | null
        }
        Insert: {
          game_name?: string | null
          last_updated?: string | null
          league_points: number
          puuid: string
          region: string
          tag_line?: string | null
        }
        Update: {
          game_name?: string | null
          last_updated?: string | null
          league_points?: number
          puuid?: string
          region?: string
          tag_line?: string | null
        }
        Relationships: []
      }
      champion_market_scores: {
        Row: {
          ban_count: number | null
          champion_alias: string | null
          champion_id: number
          champion_name: string | null
          faction: string | null
          ladder_market_score: number | null
          last_updated: string | null
          loss_count: number | null
          payout: number | null
          pick_count: number | null
          pro_ban_count: number | null
          pro_loss_count: number | null
          pro_market_score: number | null
          pro_pick_count: number | null
          pro_win_count: number | null
          roles: Json | null
          top_players: Json | null
          top_teams: Json | null
          total_points: number | null
          win_count: number | null
        }
        Insert: {
          ban_count?: number | null
          champion_alias?: string | null
          champion_id: number
          champion_name?: string | null
          faction?: string | null
          ladder_market_score?: number | null
          last_updated?: string | null
          loss_count?: number | null
          payout?: number | null
          pick_count?: number | null
          pro_ban_count?: number | null
          pro_loss_count?: number | null
          pro_market_score?: number | null
          pro_pick_count?: number | null
          pro_win_count?: number | null
          roles?: Json | null
          top_players?: Json | null
          top_teams?: Json | null
          total_points?: number | null
          win_count?: number | null
        }
        Update: {
          ban_count?: number | null
          champion_alias?: string | null
          champion_id?: number
          champion_name?: string | null
          faction?: string | null
          ladder_market_score?: number | null
          last_updated?: string | null
          loss_count?: number | null
          payout?: number | null
          pick_count?: number | null
          pro_ban_count?: number | null
          pro_loss_count?: number | null
          pro_market_score?: number | null
          pro_pick_count?: number | null
          pro_win_count?: number | null
          roles?: Json | null
          top_players?: Json | null
          top_teams?: Json | null
          total_points?: number | null
          win_count?: number | null
        }
        Relationships: []
      }
      champion_market_snapshots: {
        Row: {
          ban_count: number | null
          champion_id: number
          champion_name: string | null
          ladder_market_score: number | null
          loss_count: number | null
          pick_count: number | null
          pro_ban_count: number | null
          pro_loss_count: number | null
          pro_market_score: number | null
          pro_pick_count: number | null
          pro_win_count: number | null
          snapshot_date: string
          top_players: Json | null
          top_teams: Json | null
          total_points: number | null
          win_count: number | null
        }
        Insert: {
          ban_count?: number | null
          champion_id: number
          champion_name?: string | null
          ladder_market_score?: number | null
          loss_count?: number | null
          pick_count?: number | null
          pro_ban_count?: number | null
          pro_loss_count?: number | null
          pro_market_score?: number | null
          pro_pick_count?: number | null
          pro_win_count?: number | null
          snapshot_date: string
          top_players?: Json | null
          top_teams?: Json | null
          total_points?: number | null
          win_count?: number | null
        }
        Update: {
          ban_count?: number | null
          champion_id?: number
          champion_name?: string | null
          ladder_market_score?: number | null
          loss_count?: number | null
          pick_count?: number | null
          pro_ban_count?: number | null
          pro_loss_count?: number | null
          pro_market_score?: number | null
          pro_pick_count?: number | null
          pro_win_count?: number | null
          snapshot_date?: string
          top_players?: Json | null
          top_teams?: Json | null
          total_points?: number | null
          win_count?: number | null
        }
        Relationships: []
      }
      champion_payout_history: {
        Row: {
          champion_id: number
          id: number
          payout: number
          recorded_at: string | null
        }
        Insert: {
          champion_id: number
          id?: number
          payout: number
          recorded_at?: string | null
        }
        Update: {
          champion_id?: number
          id?: number
          payout?: number
          recorded_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "champion_payout_history_champion_id_fkey"
            columns: ["champion_id"]
            isOneToOne: false
            referencedRelation: "champion_market_scores"
            referencedColumns: ["champion_id"]
          },
        ]
      }
      match_bans: {
        Row: {
          champion_id: number
          inserted_at: string | null
          match_id: string
          team_id: number
        }
        Insert: {
          champion_id: number
          inserted_at?: string | null
          match_id: string
          team_id: number
        }
        Update: {
          champion_id?: number
          inserted_at?: string | null
          match_id?: string
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_match"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["match_id"]
          },
        ]
      }
      match_participant_stats: {
        Row: {
          assists: number | null
          champion_id: number
          champion_name: string | null
          damage_dealt: number | null
          deaths: number | null
          game_start_timestamp: number | null
          gold_earned: number | null
          inserted_at: string | null
          kills: number | null
          match_id: string
          puuid: string
          riot_id: string | null
          vision_score: number | null
          win: boolean | null
        }
        Insert: {
          assists?: number | null
          champion_id: number
          champion_name?: string | null
          damage_dealt?: number | null
          deaths?: number | null
          game_start_timestamp?: number | null
          gold_earned?: number | null
          inserted_at?: string | null
          kills?: number | null
          match_id: string
          puuid: string
          riot_id?: string | null
          vision_score?: number | null
          win?: boolean | null
        }
        Update: {
          assists?: number | null
          champion_id?: number
          champion_name?: string | null
          damage_dealt?: number | null
          deaths?: number | null
          game_start_timestamp?: number | null
          gold_earned?: number | null
          inserted_at?: string | null
          kills?: number | null
          match_id?: string
          puuid?: string
          riot_id?: string | null
          vision_score?: number | null
          win?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_participant_match"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["match_id"]
          },
        ]
      }
      matches: {
        Row: {
          added_time: string | null
          match_id: string
          processed: boolean | null
          region: string
        }
        Insert: {
          added_time?: string | null
          match_id: string
          processed?: boolean | null
          region: string
        }
        Update: {
          added_time?: string | null
          match_id?: string
          processed?: boolean | null
          region?: string
        }
        Relationships: []
      }
      players: {
        Row: {
          current_riot_id: string | null
          last_updated: string | null
          puuid: string
        }
        Insert: {
          current_riot_id?: string | null
          last_updated?: string | null
          puuid: string
        }
        Update: {
          current_riot_id?: string | null
          last_updated?: string | null
          puuid?: string
        }
        Relationships: []
      }
      pro_match_participants: {
        Row: {
          assists: number | null
          champion: string
          cs: number | null
          damage_to_champions: number | null
          deaths: number | null
          kills: number | null
          link: string
          match_time: string
          player_win: boolean
          role: string
          team: string
          tournament: string | null
        }
        Insert: {
          assists?: number | null
          champion: string
          cs?: number | null
          damage_to_champions?: number | null
          deaths?: number | null
          kills?: number | null
          link: string
          match_time: string
          player_win: boolean
          role: string
          team: string
          tournament?: string | null
        }
        Update: {
          assists?: number | null
          champion?: string
          cs?: number | null
          damage_to_champions?: number | null
          deaths?: number | null
          kills?: number | null
          link?: string
          match_time?: string
          player_win?: boolean
          role?: string
          team?: string
          tournament?: string | null
        }
        Relationships: []
      }
      pro_matches: {
        Row: {
          id: string
          inserted_at: string | null
          match_time: string
          team1: string
          team1_bans: string[] | null
          team1_picks: string[] | null
          team2: string
          team2_bans: string[] | null
          team2_picks: string[] | null
          tournament: string
          win_team: string
        }
        Insert: {
          id?: string
          inserted_at?: string | null
          match_time: string
          team1: string
          team1_bans?: string[] | null
          team1_picks?: string[] | null
          team2: string
          team2_bans?: string[] | null
          team2_picks?: string[] | null
          tournament: string
          win_team: string
        }
        Update: {
          id?: string
          inserted_at?: string | null
          match_time?: string
          team1?: string
          team1_bans?: string[] | null
          team1_picks?: string[] | null
          team2?: string
          team2_bans?: string[] | null
          team2_picks?: string[] | null
          tournament?: string
          win_team?: string
        }
        Relationships: []
      }
    }
    Views: {
      champion_market_30d_aggregated: {
        Row: {
          champion_alias: string | null
          champion_id: number | null
          champion_name: string | null
          latest_snapshot: string | null
          payout: number | null
          sma_30d_ladder: number | null
          sma_30d_pro: number | null
          sma_30d_total_points: number | null
          top_players: Json | null
          top_teams: Json | null
        }
        Relationships: []
      }
      ml_blue_red_matchups: {
        Row: {
          assist_diff: number | null
          blue_champion: string | null
          blue_player: string | null
          blue_team: string | null
          blue_win: boolean | null
          cs_diff: number | null
          death_diff: number | null
          dmg_diff: number | null
          kill_diff: number | null
          match_time: string | null
          red_champion: string | null
          red_player: string | null
          red_team: string | null
          role: string | null
          tournament: string | null
        }
        Relationships: []
      }
      ml_training_dataset: {
        Row: {
          blue_team: string | null
          blue_top_player: string | null
          blue_top_rolling_cs: number | null
          blue_top_rolling_kills: number | null
          id: string | null
          match_time: string | null
          red_team: string | null
          red_top_player: string | null
          red_top_rolling_cs: number | null
          red_top_rolling_kills: number | null
          tournament: string | null
        }
        Relationships: []
      }
      player_rolling_stats: {
        Row: {
          match_id: string | null
          match_time: string | null
          player_name: string | null
          role: string | null
          rolling_cs: number | null
          rolling_kills: number | null
          team_name: string | null
        }
        Relationships: []
      }
      pro_lane_matchups: {
        Row: {
          loser_assists: number | null
          loser_champion: string | null
          loser_cs: number | null
          loser_damage: number | null
          loser_deaths: number | null
          loser_kills: number | null
          loser_name: string | null
          loser_team: string | null
          match_time: string | null
          role: string | null
          tournament: string | null
          winner_assists: number | null
          winner_champion: string | null
          winner_cs: number | null
          winner_damage: number | null
          winner_deaths: number | null
          winner_kills: number | null
          winner_name: string | null
          winner_team: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      calculate_market_prices: {
        Args: { end_ms: number; start_ms: number }
        Returns: undefined
      }
      check_pipeline_heartbeat: { Args: never; Returns: undefined }
      get_market_movers: {
        Args: { p_hours_back?: number }
        Returns: {
          champion_id: number
          champion_name: string
          current_payout: number
          historical_payout: number
          payout_delta: number
        }[]
      }
      get_reddit_leaderboard: {
        Args: never
        Returns: {
          champion_alias: string
          champion_id: number
          champion_name: string
          current_rank: number
          previous_rank: number
          rank_change: number
          top_players: Json
          total_points: number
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
  public: {
    Tables: {
      global_economy: {
        Row: {
          id: number
          last_updated: string
          payout_pool: number
        }
        Insert: {
          id: number
          last_updated?: string
          payout_pool?: number
        }
        Update: {
          id?: number
          last_updated?: string
          payout_pool?: number
        }
        Relationships: []
      }
      market_assets: {
        Row: {
          asset_id: string
          category: string
          cumulative_yield_per_share: number
          current_price: number | null
          external_id: string
          last_updated: string | null
          name: string
          odometer_last_updated_at: string | null
          payout_rate_per_second: number | null
        }
        Insert: {
          asset_id?: string
          category: string
          cumulative_yield_per_share?: number
          current_price?: number | null
          external_id: string
          last_updated?: string | null
          name: string
          odometer_last_updated_at?: string | null
          payout_rate_per_second?: number | null
        }
        Update: {
          asset_id?: string
          category?: string
          cumulative_yield_per_share?: number
          current_price?: number | null
          external_id?: string
          last_updated?: string | null
          name?: string
          odometer_last_updated_at?: string | null
          payout_rate_per_second?: number | null
        }
        Relationships: []
      }
      price_history: {
        Row: {
          asset_id: string
          game_namespace: string
          id: string
          price: number
          recorded_at: string | null
        }
        Insert: {
          asset_id: string
          game_namespace: string
          id?: string
          price: number
          recorded_at?: string | null
        }
        Update: {
          asset_id?: string
          game_namespace?: string
          id?: string
          price?: number
          recorded_at?: string | null
        }
        Relationships: []
      }
      user_engagement: {
        Row: {
          created_at: string
          current_streak: number
          last_action_date: string | null
          new_player_claimed: boolean
          user_id: string
        }
        Insert: {
          created_at?: string
          current_streak?: number
          last_action_date?: string | null
          new_player_claimed?: boolean
          user_id: string
        }
        Update: {
          created_at?: string
          current_streak?: number
          last_action_date?: string | null
          new_player_claimed?: boolean
          user_id?: string
        }
        Relationships: []
      }
      user_holdings: {
        Row: {
          asset_id: string
          average_buy_price: number
          entry_index: number
          last_updated: string
          shares: number
          user_id: string
        }
        Insert: {
          asset_id: string
          average_buy_price?: number
          entry_index?: number
          last_updated?: string
          shares?: number
          user_id: string
        }
        Update: {
          asset_id?: string
          average_buy_price?: number
          entry_index?: number
          last_updated?: string
          shares?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_holdings_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "market_assets"
            referencedColumns: ["asset_id"]
          },
          {
            foreignKeyName: "user_holdings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      user_transactions: {
        Row: {
          asset_id: string
          asset_name: string | null
          created_at: string
          game_namespace: string
          id: string
          price_per_share: number
          shares: number
          tax_amount: number
          tax_processed: boolean
          total_value: number
          transaction_type: string
          user_id: string
        }
        Insert: {
          asset_id: string
          asset_name?: string | null
          created_at?: string
          game_namespace: string
          id?: string
          price_per_share: number
          shares: number
          tax_amount?: number
          tax_processed?: boolean
          total_value: number
          transaction_type: string
          user_id: string
        }
        Update: {
          asset_id?: string
          asset_name?: string | null
          created_at?: string
          game_namespace?: string
          id?: string
          price_per_share?: number
          shares?: number
          tax_amount?: number
          tax_processed?: boolean
          total_value?: number
          transaction_type?: string
          user_id?: string
        }
        Relationships: []
      }
      user_wallets: {
        Row: {
          balance: number
          created_at: string
          id: string
          pending_payout: number
        }
        Insert: {
          balance?: number
          created_at?: string
          id: string
          pending_payout?: number
        }
        Update: {
          balance?: number
          created_at?: string
          id?: string
          pending_payout?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_streak_bonus: { Args: never; Returns: Json }
      claim_yield: { Args: never; Returns: Json }
      get_current_asset_odometer: {
        Args: { p_asset_id: string }
        Returns: number
      }
      get_user_dashboard_stats: { Args: { p_user_id: string }; Returns: Json }
      liquidate_abandoned_guests: { Args: never; Returns: number }
      process_unprocessed_taxes: { Args: never; Returns: Json }
      sync_user_yield: { Args: { p_user_id: string }; Returns: number }
      trade_asset: {
        Args: { p_asset_id: string; p_is_buy: boolean; p_shares: number }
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
  lol: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
