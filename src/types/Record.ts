export interface TrackListEntry {
  position: string;
  title: string;
  duration: string;
  type_?: string;
}

export interface Record {
  id: number;
  title: string;
  artist: string;
  coverImage?: string;
  supabase_image_url?: string;
  /** Precomputed hex of the cover's dominant color (e.g. "#1a2b3c"). */
  dominant_color?: string | null;
  dateAdded: string;
  format_name?: string;
  format_descriptions?: string[];
  format_quantity?: number;
  genres?: string[];
  styles?: string[];
  year?: number;
  /**
   * Original release date of the album (ISO 8601, variable precision:
   * "1959-08-17", "1972-03", or "1959"), sourced from MusicBrainz/Discogs.
   * Unlike `year` (the owned pressing's year) this reflects the album's real
   * era, so the collection is grouped by year/decade on this.
   */
  original_release_date?: string | null;
  duration_seconds?: number;
  acquired_at?: string | null;
  /** When the Discogs sync first inserted this row (DB default now()). */
  created_at?: string;
  purchase_location?: string | null;
  tags?: string[];
  is_favorite?: boolean;
  tracklist?: TrackListEntry[] | null;
}

export type WishlistRecord = Pick<
  Record,
  "id" | "title" | "artist" | "coverImage" | "supabase_image_url" | "format_name" | "genres" | "styles" | "year" | "duration_seconds"
>;

export type SortField = "dateAdded" | "artist" | "title" | "year" | "plays";
export type SortOrder = "asc" | "desc";
