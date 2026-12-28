import { createContext } from "react";
import type { TrackListEntry } from "../../types/Record";

/** The record's tracklist, so `<Track n={3} />` can name and link the track. */
export const ArticleTracksContext = createContext<TrackListEntry[]>([]);
