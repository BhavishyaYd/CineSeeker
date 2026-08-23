// js/watchlist.js
// Syncs the local favorites list (localStorage, via utils.js) with a
// Supabase table for signed-in users, so a watchlist follows the user across
// devices. Guests keep working exactly as before, purely on localStorage.
import { supabase, isSupabaseConfigured } from "./supabaseClient.js";
import { getCurrentUser } from "./auth.js";
import { getFavorites, saveFavorites } from "./utils.js";
import { renderToast } from "./components.js";

const TABLE = "watchlist";
let syncing = false;

function toRow(movie, userId) {
  return {
    user_id: userId,
    movie_id: Number(movie.id),
    title: movie.title,
    poster_path: movie.poster_path || null,
    backdrop_path: movie.backdrop_path || null,
    vote_average: movie.vote_average || 0,
    release_date: movie.release_date || "",
    overview: movie.overview || "",
  };
}

function fromRow(row) {
  return {
    id: row.movie_id,
    title: row.title,
    poster_path: row.poster_path,
    backdrop_path: row.backdrop_path,
    vote_average: row.vote_average,
    release_date: row.release_date,
    overview: row.overview,
    genre_ids: [],
    genres: [],
  };
}

// Called once right after sign-in: merges whatever the user had locally
// (as a guest) with whatever is already saved in the cloud, then makes both
// sides match the merged result.
export async function mergeAndSyncOnSignIn() {
  if (!isSupabaseConfigured || syncing) return;
  const user = getCurrentUser();
  if (!user) return;

  syncing = true;
  try {
    const { data: cloudRows, error } = await supabase.from(TABLE).select("*").eq("user_id", user.id);
    if (error) throw error;

    const localFavorites = getFavorites();
    const cloudFavorites = (cloudRows || []).map(fromRow);

    const merged = [...localFavorites];
    cloudFavorites.forEach((cloudMovie) => {
      if (!merged.some((movie) => Number(movie.id) === Number(cloudMovie.id))) {
        merged.push(cloudMovie);
      }
    });

    saveFavorites(merged);
    await pushFullSync(merged, user.id);
    window.dispatchEvent(new CustomEvent("cineseeker:favorites-changed"));
  } catch (error) {
    console.error("Watchlist merge failed:", error);
    renderToast("Couldn't sync your watchlist right now.", "error");
  } finally {
    syncing = false;
  }
}

// Pushes the full current local favorites list to Supabase, upserting
// current items and deleting anything no longer favorited locally.
export async function pushFullSync(favorites = getFavorites(), userId = getCurrentUser()?.id) {
  if (!isSupabaseConfigured || !userId) return;

  try {
    const { data: existingRows, error: fetchError } = await supabase.from(TABLE).select("movie_id").eq("user_id", userId);
    if (fetchError) throw fetchError;

    const keepIds = favorites.map((movie) => Number(movie.id));
    const existingIds = (existingRows || []).map((row) => Number(row.movie_id));
    const idsToDelete = existingIds.filter((id) => !keepIds.includes(id));

    if (favorites.length) {
      const rows = favorites.map((movie) => toRow(movie, userId));
      const { error: upsertError } = await supabase.from(TABLE).upsert(rows, { onConflict: "user_id,movie_id" });
      if (upsertError) throw upsertError;
    }

    if (idsToDelete.length) {
      const { error: deleteError } = await supabase.from(TABLE).delete().eq("user_id", userId).in("movie_id", idsToDelete);
      if (deleteError) throw deleteError;
    }
  } catch (error) {
    console.error("Watchlist sync failed:", error);
  }
}

// Wires up automatic cloud sync: call once per page after initAuthUI().
export function initWatchlistSync() {
  if (!isSupabaseConfigured) return;

  window.addEventListener("cineseeker:auth-changed", (event) => {
    if (event.detail?.user) {
      mergeAndSyncOnSignIn();
    }
  });

  window.addEventListener("cineseeker:favorites-changed", () => {
    const user = getCurrentUser();
    if (user) {
      pushFullSync(getFavorites(), user.id);
    }
  });
}
