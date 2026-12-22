import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import type { ListEntry } from "@/types/anime";

type SavedEntry = ListEntry & { id: string };
type ApiEntry = Omit<SavedEntry, "score" | "notes"> & {
  score: number | null;
  notes: string | null;
};

type EntriesContextValue = {
  entries: SavedEntry[];
  isLoading: boolean;
  isSaving: boolean;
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
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function load() {
      try {
        const result = await request<{ entries: ApiEntry[] }>("/entries", { signal });
        if (!signal.aborted) setEntries(result.entries.map(fromApi));
      } catch (cause) {
        if (!signal.aborted) {
          setError(cause instanceof ApiError ? cause.message : "Could not load your list.");
        }
      } finally {
        if (!signal.aborted) setIsLoading(false);
      }
    }

    void load();
    return () => {
      controller.abort();
      pending.current?.abort();
    };
  }, [user, request, revision]);

  function refresh() {
    if (isLoading || pending.current) return;
    setError(null);
    setIsLoading(true);
    setRevision((value) => value + 1);
  }

  async function mutate(animeId: string, method: "POST" | "PATCH" | "DELETE", body?: object) {
    if (!user || isLoading || pending.current) return false;
    let path: `/${string}` = "/entries";
    if (method !== "POST") {
      const existing = entries.find((entry) => entry.animeId === animeId);
      if (!existing) {
        setError("Entry not found. Refresh your list.");
        return false;
      }
      path = `/entries/${existing.id}`;
    }

    const controller = new AbortController();
    pending.current = controller;
    setIsSaving(true);
    setError(null);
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
      return true;
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof ApiError ? cause.message : "Could not save your changes.");
      }
      return false;
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setIsSaving(false);
    }
  }

  function addEntry(entry: ListEntry) {
    return mutate(entry.animeId, "POST", { animeId: entry.animeId, ...editableFields(entry) });
  }

  function updateEntry(entry: ListEntry) {
    return mutate(entry.animeId, "PATCH", editableFields(entry));
  }

  function removeEntry(animeId: string) {
    return mutate(animeId, "DELETE");
  }

  return (
    <EntriesContext.Provider
      value={{ entries, isLoading, isSaving, error, refresh, addEntry, updateEntry, removeEntry }}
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
