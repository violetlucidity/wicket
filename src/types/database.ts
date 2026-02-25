export type Json = string | number | boolean | null | { [key: string]: Json } | Json[]

export interface Database {
  public: {
    Tables: {
      links: {
        Row: {
          id: string
          user_id: string
          url: string
          title: string | null
          description: string | null
          image_url: string | null
          site_name: string | null
          favicon_url: string | null
          reader_html: string | null
          is_read: boolean
          is_archived: boolean
          read_at: string | null
          sr_due_at: string | null
          sr_interval: number
          sr_ease: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          url: string
          title?: string | null
          description?: string | null
          image_url?: string | null
          site_name?: string | null
          favicon_url?: string | null
          reader_html?: string | null
          is_read?: boolean
          is_archived?: boolean
          read_at?: string | null
          sr_due_at?: string | null
          sr_interval?: number
          sr_ease?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          url?: string
          title?: string | null
          description?: string | null
          image_url?: string | null
          site_name?: string | null
          favicon_url?: string | null
          reader_html?: string | null
          is_read?: boolean
          is_archived?: boolean
          read_at?: string | null
          sr_due_at?: string | null
          sr_interval?: number
          sr_ease?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      tags: {
        Row: {
          id: string
          user_id: string
          name: string
          color: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          color?: string
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          color?: string
          created_at?: string
        }
        Relationships: []
      }
      link_tags: {
        Row: {
          link_id: string
          tag_id: string
        }
        Insert: {
          link_id: string
          tag_id: string
        }
        Update: {
          link_id?: string
          tag_id?: string
        }
        Relationships: []
      }
      sr_reviews: {
        Row: {
          id: string
          link_id: string
          user_id: string
          rating: number
          reviewed_at: string
        }
        Insert: {
          id?: string
          link_id: string
          user_id: string
          rating: number
          reviewed_at?: string
        }
        Update: never
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      search_links: {
        Args: { p_user_id: string; p_query: string; p_limit?: number; p_offset?: number }
        Returns: {
          id: string; url: string; title: string | null; description: string | null
          image_url: string | null; site_name: string | null; favicon_url: string | null
          is_read: boolean; is_archived: boolean; created_at: string; rank: number
        }[]
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

// Convenience type aliases
export type Link    = Database['public']['Tables']['links']['Row']
export type Tag     = Database['public']['Tables']['tags']['Row']
export type LinkTag = Database['public']['Tables']['link_tags']['Row']

export interface LinkWithTags extends Link {
  tags: Tag[]
}
