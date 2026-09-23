import { useCallback, useEffect, useRef, useState } from "react";
import type { Quote } from "../types/quote";
import { FALLBACK_QUOTES } from "../data/fallbackQuotes";

const CACHE_KEY = "runa.quotes.cache";
const CACHE_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours
const FETCH_TIMEOUT_MS = 4000;

interface CachedQuotes {
  quotes: Quote[];
  fetchedAt: number;
}

// ---- cache helpers -------------------------------------------------
function readCache(): Quote[] | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;

    const parsed: CachedQuotes = JSON.parse(raw);
    const isFresh = Date.now() - parsed.fetchedAt < CACHE_TTL_MS;

    if (!isFresh || !Array.isArray(parsed.quotes) || parsed.quotes.length === 0) {
      return null;
    }
    return parsed.quotes;
  } catch {
    return null;
  }
}

function writeCache(quotes: Quote[]) {
  try {
    const payload: CachedQuotes = { quotes, fetchedAt: Date.now() };
    localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  } catch {
    // storage unavailable — silently skip
  }
}

function pickRandom(quotes: Quote[]): Quote {
  return quotes[Math.floor(Math.random() * quotes.length)];
}

// ---- the hook ------------------------------------------------------
export function useQuote() {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [source, setSource] = useState<"network" | "cache" | "fallback">(
    "fallback",
  );
  const [loading, setLoading] = useState(true);

  // Guards against double-invocation in React StrictMode / HMR
  const didInit = useRef(false);

  const refresh = useCallback(async () => {
    setLoading(true);

    // 1. Cache first — instant, synchronous, no network
    const cached = readCache();
    if (cached) {
      setQuote(pickRandom(cached));
      setSource("cache");
      setLoading(false);
      return;
    }

    // 2. Cache empty or stale — try network once, with timeout
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(
        () => controller.abort(),
        FETCH_TIMEOUT_MS,
      );

      const res = await fetch("https://dummyjson.com/quotes?limit=100", {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = (await res.json()) as { quotes: Quote[] };
      if (data.quotes?.length) {
        writeCache(data.quotes);
        setQuote(pickRandom(data.quotes));
        setSource("network");
        setLoading(false);
        return;
      }
      throw new Error("Empty quotes array");
    } catch {
      // 3. Network failed or timed out — fall back
      setQuote(pickRandom(FALLBACK_QUOTES));
      setSource("fallback");
      setLoading(false);
    }
  }, []);

  // Auto-run once per mount
  useEffect(() => {
    if (didInit.current) return;
    didInit.current = true;
    refresh();
  }, [refresh]);

  return { quote, source, loading, refresh };
}