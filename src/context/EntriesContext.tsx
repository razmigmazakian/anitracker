import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import type { ListEntry } from "@/types/anime";

type SavedEntry = ListEntry & { id: string };
type ApiEntry = Omit<SavedEntry, "score" | "notes"> & {
  score: number | null;
  notes: string | null;
};

type Change = "save" | "remove" | "episode";
type EntryChange = { animeId: string; action: Change };
type SaveError = EntryChange & { message: string };

type EntriesContextValue = {
  entries: SavedEntry[];
  isLoading: boolean;
  isSaving: boolean;
  saveError: SaveError | null;
  success: EntryChange | null;
  logEpisode: (animeId: string) => Promise<boolean>;
  error: string | null;
  refresh: () => void;
  addEntry: (entry: ListEntry) => Promise<boolean>;
  updateEntry: (entry: ListEntry) => Promise<boolean>;
  removeEntry: (animeId: string) => Promise<boolean>;
};

const EntriesContext = createContext<EntriesContextValue | null>(null);

function fromApi({ id, animeId, status, episodesWatched, score, notes }: ApiEntry): SavedEntry {
  return { id, animeId, status, episodesWatched, score: score ?? undefined, notes: notes ?? undefined };
}

function editableFields({ status, episodesWatched, score, notes }: ListEntry) {
  return { status, episodesWatched, score: score ?? null, notes: notes ?? null };
}

// The root layout remounts this provider when the account changes.
export function EntriesProvider({ children }: { children: ReactNode }) {
  const { user, request } = useAuth();
  const [entries, setEntries] = useState<SavedEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [success, setSuccess] = useState<EntryChange | null>(null);
  const [saveError, setSaveError] = useState<SaveError | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => setSuccess(null), 3000);
    return () => clearTimeout(timer);
  }, [success]);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timeout = setTimeout(() => {
      controller.abort();
      setError("Loading your list took too long. Please try again.");
      setIsLoading(false);
    }, 15000);

    async function load() {
      try {
        const result = await request<{ entries: ApiEntry[] }>("/entries", { signal });
        if (!signal.aborted) setEntries(result.entries.map(fromApi));
      } catch (cause) {
        if (!signal.aborted) {
          setError(cause instanceof ApiError ? cause.message : "Could not load your list.");
        }
      } finally {
        clearTimeout(timeout);
        if (!signal.aborted) setIsLoading(false);
      }
    }

    void load();
    return () => {
      clearTimeout(timeout);
      controller.abort();
      pending.current?.abort();
    };
  }, [user, request, revision]);

  function refresh() {
    if (isLoading || pending.current) return;
    setError(null);
    setSaveError(null);
    setSuccess(null);
    setIsLoading(true);
    setRevision((value) => value + 1);
  }

  async function mutate(
    animeId: string, action: Change, method: "POST" | "PATCH" | "DELETE", body?: object,
  ) {
    if (!user || isLoading || error || pending.current) return false;
    let path: `/${string}` = "/entries";
    if (method !== "POST") {
      const existing = entries.find((entry) => entry.animeId === animeId);
      if (!existing) {
        setSaveError({ animeId, action, message: "Entry not found. Refresh your list." });
        return false;
      }
      path = `/entries/${existing.id}`;
    }

    const controller = new AbortController();
    pending.current = controller;
    setIsSaving(true);
    setSaveError(null);
    setSuccess(null);
    try {
      const result = await request<{ entry: ApiEntry } | undefined>(path, {
        method, body, signal: controller.signal,
      });
      if (controller.signal.aborted) return false;
      if (result) {
        const saved = fromApi(result.entry);
        setEntries((previous) => method === "POST"
          ? [...previous, saved]
          : previous.map((entry) => entry.id === saved.id ? saved : entry));
      } else {
        setEntries((previous) => previous.filter((entry) => entry.animeId !== animeId));
      }
      if (action !== "save") setSuccess({ action, animeId });
      return true;
    } catch (cause) {
      if (!controller.signal.aborted) {
        const message = cause instanceof ApiError ? cause.message : "Could not save your changes.";
        setSaveError({ animeId, action, message });
      }
      return false;
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setIsSaving(false);
    }
  }

  function addEntry(entry: ListEntry) {
    return mutate(entry.animeId, "save", "POST", { animeId: entry.animeId, ...editableFields(entry) });
  }

  function updateEntry(entry: ListEntry) {
    return mutate(entry.animeId, "save", "PATCH", editableFields(entry));
  }

  function removeEntry(animeId: string) {
    return mutate(animeId, "remove", "DELETE");
  }

  async function logEpisode(animeId: string) {
    const entry = entries.find((item) => item.animeId === animeId);
    if (!entry || entry.status !== "watching") return false;
    return mutate(animeId, "episode", "PATCH", { episodesWatched: entry.episodesWatched + 1 });
  }

  return (
    <EntriesContext.Provider
      value={{
        entries, isLoading, isSaving, error, saveError, success, refresh,
        addEntry, updateEntry, removeEntry, logEpisode,
      }}
    >
      {children}
    </EntriesContext.Provider>
  );
}

export function useEntries() {
  const context = useContext(EntriesContext);
  if (!context) throw new Error("useEntries must be used within EntriesProvider");
  return context;
}
