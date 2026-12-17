"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface Snapshot<T> {
  data: T;
}

interface UseUndoRedoOptions {
  maxHistory?: number;
  debounceMs?: number;
}

export function useUndoRedo<T>({
  maxHistory = 50,
  debounceMs = 500,
}: UseUndoRedoOptions) {
  const pastRef = useRef<Snapshot<T>[]>([]);
  const futureRef = useRef<Snapshot<T>[]>([]);
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<T | null>(null);

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  // Bumped on every snapshot change so consumers can prune resources (e.g.
  // ImageBitmaps) that are no longer referenced by current state or history.
  const [historyVersion, setHistoryVersion] = useState(0);

  const updateCanFlags = useCallback(() => {
    setCanUndo(pastRef.current.length > 0);
    setCanRedo(futureRef.current.length > 0);
    setHistoryVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    return () => {
      if (pendingTimerRef.current) {
        clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
    };
  }, []);

  const commitPending = useCallback(() => {
    if (pendingTimerRef.current) {
      clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    if (pendingRef.current) {
      pastRef.current.push({ data: pendingRef.current });
      if (pastRef.current.length > maxHistory) {
        pastRef.current.shift();
      }
      futureRef.current = [];
      pendingRef.current = null;
      updateCanFlags();
    }
  }, [maxHistory, updateCanFlags]);

  const flushPending = useCallback(() => {
    commitPending();
  }, [commitPending]);

  const pushConfigChange = useCallback(
    (data: T) => {
      pendingRef.current = data;
      if (pendingTimerRef.current) {
        clearTimeout(pendingTimerRef.current);
      }
      pendingTimerRef.current = setTimeout(() => {
        pendingTimerRef.current = null;
        commitPending();
      }, debounceMs);
    },
    [commitPending, debounceMs],
  );

  const pushAction = useCallback(
    (data: T) => {
      flushPending();
      pastRef.current.push({ data });
      if (pastRef.current.length > maxHistory) {
        pastRef.current.shift();
      }
      futureRef.current = [];
      updateCanFlags();
    },
    [flushPending, maxHistory, updateCanFlags],
  );

  const undo = useCallback(
    (current: T): T | null => {
      flushPending();
      if (pastRef.current.length === 0) return null;

      const snapshot = pastRef.current.pop()!;
      futureRef.current.push({ data: current });
      updateCanFlags();
      return snapshot.data;
    },
    [flushPending, updateCanFlags],
  );

  const redo = useCallback(
    (current: T): T | null => {
      flushPending();
      if (futureRef.current.length === 0) return null;

      const snapshot = futureRef.current.pop()!;
      pastRef.current.push({ data: current });
      updateCanFlags();
      return snapshot.data;
    },
    [flushPending, updateCanFlags],
  );

  const clear = useCallback(() => {
    flushPending();
    pastRef.current = [];
    futureRef.current = [];
    pendingRef.current = null;
    updateCanFlags();
  }, [flushPending, updateCanFlags]);

  const getSnapshots = useCallback((): T[] => {
    const snapshots: T[] = [];
    for (const item of pastRef.current) snapshots.push(item.data);
    for (const item of futureRef.current) snapshots.push(item.data);
    if (pendingRef.current) snapshots.push(pendingRef.current);
    return snapshots;
  }, []);

  return {
    canUndo,
    canRedo,
    historyVersion,
    pushConfigChange,
    pushAction,
    undo,
    redo,
    clear,
    getSnapshots,
  };
}
