import { useEffect, useState } from "react";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { db } from "../firebase";
import type { ExpenseRecord } from "../services/expenses";

type ExpenseRangeState = {
  expenses: ExpenseRecord[];
  loading: boolean;
  error: string;
};

type CacheEntry = ExpenseRangeState & {
  subscribers: Set<(state: ExpenseRangeState) => void>;
  unsubscribe?: () => void;
  cleanupTimer?: ReturnType<typeof setTimeout>;
  hasLoaded: boolean;
  lastUsedAt: number;
};

const cache = new Map<string, CacheEntry>();
const KEEP_LISTENER_MS = 30_000;
const CACHE_TTL_MS = 5 * 60_000;
const MAX_CACHE_ENTRIES = 20;

function recordFromSnapshot(
  id: string,
  data: Record<string, unknown>,
): ExpenseRecord {
  return {
    id,
    description: String(data.description ?? ""),
    amountPaise: Number(data.amountPaise ?? 0),
    expenseDate: String(data.expenseDate ?? ""),
    categoryId: String(data.categoryId ?? ""),
    payerUid: String(data.payerUid ?? ""),
    createdByUid: String(data.createdByUid ?? ""),
  };
}

function notify(entry: CacheEntry) {
  const state: ExpenseRangeState = {
    expenses: entry.expenses,
    loading: entry.loading,
    error: entry.error,
  };
  entry.subscribers.forEach((subscriber) => subscriber(state));
}

function pruneCache() {
  const now = Date.now();
  for (const [key, entry] of cache) {
    if (
      entry.subscribers.size === 0 &&
      !entry.unsubscribe &&
      now - entry.lastUsedAt > CACHE_TTL_MS
    ) {
      cache.delete(key);
    }
  }

  if (cache.size <= MAX_CACHE_ENTRIES) return;
  const inactiveEntries = [...cache.entries()]
    .filter(([, entry]) => entry.subscribers.size === 0 && !entry.unsubscribe)
    .sort(([, first], [, second]) => first.lastUsedAt - second.lastUsedAt);
  while (cache.size > MAX_CACHE_ENTRIES && inactiveEntries.length > 0) {
    const [key] = inactiveEntries.shift()!;
    cache.delete(key);
  }
}

function getOrCreateEntry(key: string): CacheEntry {
  let entry = cache.get(key);
  if (entry) {
    if (Date.now() - entry.lastUsedAt > CACHE_TTL_MS) {
      entry.expenses = [];
      entry.error = "";
      entry.loading = true;
      entry.hasLoaded = false;
    }
    entry.lastUsedAt = Date.now();
    return entry;
  }

  entry = {
    expenses: [],
    loading: true,
    error: "",
    subscribers: new Set(),
    hasLoaded: false,
    lastUsedAt: Date.now(),
  };
  cache.set(key, entry);
  pruneCache();
  return entry;
}

function startListener(
  entry: CacheEntry,
  householdId: string,
  startDate: string,
  endDateExclusive: string,
) {
  if (entry.unsubscribe) return;

  if (!entry.hasLoaded) entry.loading = true;
  entry.error = "";
  const expensesQuery = query(
    collection(db, "households", householdId, "expenses"),
    where("expenseDate", ">=", startDate),
    where("expenseDate", "<", endDateExclusive),
    orderBy("expenseDate", "desc"),
  );

  entry.unsubscribe = onSnapshot(
    expensesQuery,
    (snapshot) => {
      entry!.expenses = snapshot.docs.map((expenseDoc) =>
        recordFromSnapshot(expenseDoc.id, expenseDoc.data()),
      );
      entry!.loading = false;
      entry!.error = "";
      entry!.hasLoaded = true;
      entry!.lastUsedAt = Date.now();
      notify(entry!);
    },
    (listenError) => {
      entry!.loading = false;
      entry!.error = listenError.message;
      entry!.unsubscribe?.();
      entry!.unsubscribe = undefined;
      notify(entry!);
    },
  );
  notify(entry);
}

export function useExpensesInRange(
  householdId: string,
  startDate: string,
  endDateExclusive: string,
  enabled = true,
): ExpenseRangeState {
  const key = `${householdId}:${startDate}:${endDateExclusive}`;
  const [result, setResult] = useState<{ key: string; state: ExpenseRangeState }>({
    key,
    state: { expenses: [], loading: enabled, error: "" },
  });

  useEffect(() => {
    if (!enabled || !householdId || !startDate || !endDateExclusive) {
      setResult({ key, state: { expenses: [], loading: false, error: "" } });
      return;
    }

    const entry = getOrCreateEntry(key);
    const receiveState = (nextState: ExpenseRangeState) =>
      setResult({ key, state: nextState });
    entry.subscribers.add(receiveState);
    entry.lastUsedAt = Date.now();

    if (entry.cleanupTimer) {
      clearTimeout(entry.cleanupTimer);
      entry.cleanupTimer = undefined;
    }

    setResult({
      key,
      state: {
        expenses: entry.expenses,
        loading: entry.hasLoaded ? false : entry.loading,
        error: entry.error,
      },
    });
    startListener(entry, householdId, startDate, endDateExclusive);

    return () => {
      entry.subscribers.delete(receiveState);
      if (entry.subscribers.size > 0) return;

      entry.cleanupTimer = setTimeout(() => {
        if (entry.subscribers.size > 0) return;
        entry.unsubscribe?.();
        entry.unsubscribe = undefined;
        entry.cleanupTimer = undefined;
        entry.lastUsedAt = Date.now();
        pruneCache();
      }, KEEP_LISTENER_MS);
    };
  }, [enabled, endDateExclusive, householdId, key, startDate]);

  return result.key === key
    ? result.state
    : { expenses: [], loading: enabled, error: "" };
}
