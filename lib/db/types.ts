// Hand-authored to match supabase/migrations/*. Regenerate with
// `npx supabase gen types typescript` once a local (Docker) or cloud instance
// exists; the shape below is the interim source of truth for typed queries.

export type Json = string | number | boolean | null | { [key: string]: Json } | Json[];

export type Database = {
  public: {
    Tables: {
      profile: {
        Row: { id: string; display_name: string | null; created_at: string };
        Insert: { id: string; display_name?: string | null; created_at?: string };
        Update: { id?: string; display_name?: string | null; created_at?: string };
        Relationships: [];
      };
      loadout: {
        Row: {
          id: string;
          owner_id: string;
          title_id: string;
          data_version: string | null;
          name: string;
          notes: string | null;
          selection: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          title_id: string;
          data_version?: string | null;
          name: string;
          notes?: string | null;
          selection: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title_id?: string;
          data_version?: string | null;
          name?: string;
          notes?: string | null;
          selection?: Json;
        };
        Relationships: [];
      };
      share_link: {
        Row: {
          id: string;
          loadout_id: string;
          owner_id: string;
          token: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          loadout_id: string;
          owner_id: string;
          token: string;
          is_active?: boolean;
          created_at?: string;
        };
        Update: { is_active?: boolean };
        Relationships: [];
      };
      goal: {
        Row: {
          id: string;
          owner_id: string;
          title_id: string;
          data_version: string | null;
          name: string;
          selection: Json;
          collected: Json;
          crafted: Json;
          hunter_rank: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          title_id: string;
          data_version?: string | null;
          name: string;
          selection: Json;
          collected?: Json;
          crafted?: Json;
          hunter_rank?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          data_version?: string | null;
          selection?: Json;
          collected?: Json;
          crafted?: Json;
          hunter_rank?: string | null;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      get_shared_loadout: {
        Args: { share_token: string };
        Returns: {
          title_id: string;
          data_version: string | null;
          name: string;
          selection: Json;
        }[];
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
}
