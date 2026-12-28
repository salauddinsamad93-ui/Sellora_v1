import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export interface NavStackEntry<TSnapshot = unknown> {
  snapshot: TSnapshot;
  modalIds: string[];
  scrollY: number;
}

interface HistoryStatePayload<TSnapshot = unknown> {
  __vexisoStorefront: true;
  vexisoDepth: number;
  depth?: number;
  entry: NavStackEntry<TSnapshot>;
}

interface PendingRootRedirect<TSnapshot = unknown> {
  snapshot: TSnapshot;
  scrollTop?: boolean;
}

interface NavigationStackContextValue {
  /** Single entry point for ALL Back arrows (←), modal closes, and hardware Back */
  goBack: () => void;
  /** True while popstate is restoring state so effects never push duplicate history */
  isHandlingPopRef: React.MutableRefObject<boolean>;
  /** Current navigation stack depth (0 === root) */
  getStackDepth: () => number;
  /** Register/unregister snapshot handler owned by root App */
  setSnapshotAdapter: <TSnapshot>(adapter: {
    getCurrentSnapshot: () => TSnapshot;
    onRestoreSnapshot: (snapshot: TSnapshot) => void;
    areEqual: (a: TSnapshot, b: TSnapshot) => boolean;
  }) => void;
  /** Initialize root history entry on mount or reload */
  initRoot: <TSnapshot>(initialSnapshot: TSnapshot) => void;
  /** Commit depth-0 root snapshot & clear forward stack */
  commitRootAtDepthZero: <TSnapshot>(
    rootSnap: TSnapshot,
    scrollTop?: boolean,
    urlUpdater?: (url: URL) => boolean
  ) => void;
  /** Push a new view/sub-section snapshot onto the stack */
  pushSnapshot: <TSnapshot>(
    nextSnap: TSnapshot,
    options?: { scrollTop?: boolean }
  ) => void;
  /** Replace the current top snapshot without changing depth */
  replaceSnapshot: <TSnapshot>(
    nextSnap: TSnapshot,
    options?: { scrollTop?: boolean }
  ) => void;
  /** Unwind all history entries back to depth 0 with target root snapshot */
  clearToRoot: <TSnapshot>(
    targetRoot: TSnapshot,
    options?: { scrollTop?: boolean; urlUpdater?: (url: URL) => boolean }
  ) => void;
  /** Seed `[rootSnap, deepLinkSnap]` cleanly at depth 0 -> 1 */
  pushDeepLinkPair: <TSnapshot>(
    rootSnap: TSnapshot,
    deepLinkSnap: TSnapshot,
    rootUrl: string,
    deepLinkUrl: string
  ) => void;
  /** Register a modal/sheet close callback by unique layerId */
  registerModalLayer: (layerId: string, onClose: () => void) => void;
  unregisterModalLayer: (layerId: string) => void;
  pushModalLayer: (layerId: string) => void;
  closeModalLayer: (layerId: string) => void;
  clearAllModalLayers: () => void;
}

const NavigationStackContext =
  createContext<NavigationStackContextValue | null>(null);

function isStorefrontHistoryState(
  state: unknown
): state is HistoryStatePayload<unknown> {
  return Boolean(
    state &&
      typeof state === "object" &&
      (state as HistoryStatePayload).__vexisoStorefront === true &&
      "entry" in (state as Record<string, unknown>)
  );
}

export function NavigationStackProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const navStackRef = useRef<NavStackEntry<unknown>[]>([]);
  const depthRef = useRef<number>(0);
  const isHandlingPopRef = useRef<boolean>(false);
  const modalClosersRef = useRef<Map<string, () => void>>(new Map());

  const adapterRef = useRef<{
    getCurrentSnapshot: () => unknown;
    onRestoreSnapshot: (snapshot: unknown) => void;
    areEqual: (a: unknown, b: unknown) => boolean;
  } | null>(null);

  const pendingRootRedirectRef = useRef<PendingRootRedirect<unknown> | null>(
    null
  );
  const rootRedirectTimerRef = useRef<number | null>(null);
  const backFallbackTimerRef = useRef<number | null>(null);
  const [popFlushSeq, setPopFlushSeq] = useState(0);

  // Release isHandlingPopRef right after React finishes committing popstate updates
  useEffect(() => {
    if (popFlushSeq > 0) {
      isHandlingPopRef.current = false;
    }
  }, [popFlushSeq]);

  const setSnapshotAdapter = useCallback(
    <TSnapshot,>(adapter: {
      getCurrentSnapshot: () => TSnapshot;
      onRestoreSnapshot: (snapshot: TSnapshot) => void;
      areEqual: (a: TSnapshot, b: TSnapshot) => boolean;
    }) => {
      adapterRef.current = adapter as {
        getCurrentSnapshot: () => unknown;
        onRestoreSnapshot: (snapshot: unknown) => void;
        areEqual: (a: unknown, b: unknown) => boolean;
      };
    },
    []
  );

  const getStackDepth = useCallback(() => depthRef.current, []);

  const restoreScrollY = useCallback((scrollY: number) => {
    if (typeof window === "undefined") return;
    const target = Math.max(0, scrollY || 0);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: target, behavior: "instant" as ScrollBehavior });
      });
    });
  }, []);

  const applyPopToTarget = useCallback(
    (
      leavingEntry: NavStackEntry<unknown> | undefined,
      targetEntry: NavStackEntry<unknown>,
      targetDepth: number
    ) => {
      isHandlingPopRef.current = true;
      depthRef.current = targetDepth;

      const targetModalSet = new Set(targetEntry.modalIds || []);
      const leavingModals = leavingEntry?.modalIds || [];

      // Close any modals present on the leaving entry (in reverse LIFO order) that aren't in target
      for (let i = leavingModals.length - 1; i >= 0; i -= 1) {
        const modalId = leavingModals[i];
        if (!targetModalSet.has(modalId)) {
          modalClosersRef.current.get(modalId)?.();
        }
      }

      if (targetEntry.snapshot !== undefined && adapterRef.current) {
        adapterRef.current.onRestoreSnapshot(targetEntry.snapshot);
      }

      // Restore scrollY when returning to a non-modal view or earlier scroll context
      const changedSnapshot =
        Boolean(leavingEntry) &&
        Boolean(adapterRef.current) &&
        !adapterRef.current!.areEqual(
          leavingEntry!.snapshot,
          targetEntry.snapshot
        );
      if (changedSnapshot || leavingModals.length === 0) {
        restoreScrollY(targetEntry.scrollY || 0);
      }

      setPopFlushSeq((s) => s + 1);
    },
    [restoreScrollY]
  );

  const commitRootAtDepthZero = useCallback(
    <TSnapshot,>(
      rootSnap: TSnapshot,
      scrollTop?: boolean,
      urlUpdater?: (url: URL) => boolean
    ) => {
      const rootEntry: NavStackEntry<TSnapshot> = {
        snapshot: rootSnap,
        modalIds: [],
        scrollY: 0,
      };
      navStackRef.current = [rootEntry];
      depthRef.current = 0;

      // Close any open local modals if resetting to root
      modalClosersRef.current.forEach((closer) => {
        closer();
      });

      adapterRef.current?.onRestoreSnapshot(rootSnap);

      try {
        let updatedHref: string | undefined;
        if (urlUpdater && typeof window !== "undefined") {
          const nextUrl = new URL(window.location.href);
          if (urlUpdater(nextUrl)) {
            updatedHref = nextUrl.toString();
          }
        }
        const payload: HistoryStatePayload<TSnapshot> = {
          __vexisoStorefront: true,
          vexisoDepth: 0,
          depth: 0,
          entry: rootEntry,
        };
        if (updatedHref) {
          window.history.replaceState(payload, "", updatedHref);
        } else {
          window.history.replaceState(payload, "");
        }
      } catch {
        // ignore restricted frame history errors
      }

      if (scrollTop && typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      }
    },
    []
  );

  const initRoot = useCallback(<TSnapshot,>(initialSnapshot: TSnapshot) => {
    try {
      const existing = window.history.state;
      if (isStorefrontHistoryState(existing)) {
        const d =
          typeof existing.vexisoDepth === "number"
            ? Math.max(0, existing.vexisoDepth)
            : typeof existing.depth === "number"
            ? Math.max(0, existing.depth)
            : 0;
        const entry: NavStackEntry<TSnapshot> = {
          snapshot: existing.entry.snapshot as TSnapshot,
          modalIds: [],
          scrollY: existing.entry.scrollY || 0,
        };
        depthRef.current = d;
        const rebuilt: NavStackEntry<unknown>[] = Array.from(
          { length: d + 1 },
          () => entry
        );
        navStackRef.current = rebuilt;
        adapterRef.current?.onRestoreSnapshot(entry.snapshot);
        return;
      }

      const rootEntry: NavStackEntry<TSnapshot> = {
        snapshot: initialSnapshot,
        modalIds: [],
        scrollY: 0,
      };
      navStackRef.current = [rootEntry];
      depthRef.current = 0;
      window.history.replaceState(
        {
          __vexisoStorefront: true,
          vexisoDepth: 0,
          depth: 0,
          entry: rootEntry,
        } satisfies HistoryStatePayload<TSnapshot>,
        ""
      );
    } catch {
      navStackRef.current = [
        { snapshot: initialSnapshot, modalIds: [], scrollY: 0 },
      ];
      depthRef.current = 0;
    }
  }, []);

  const pushSnapshot = useCallback(
    <TSnapshot,>(nextSnap: TSnapshot, options?: { scrollTop?: boolean }) => {
      if (isHandlingPopRef.current) return;
      const adapter = adapterRef.current;
      const currSnap = adapter ? adapter.getCurrentSnapshot() : undefined;
      const stack = navStackRef.current;
      const currentTop = stack[stack.length - 1];

      if (
        currSnap !== undefined &&
        adapter &&
        adapter.areEqual(currSnap, nextSnap) &&
        (!currentTop || currentTop.modalIds.length === 0)
      ) {
        return;
      }

      const currentScroll =
        typeof window !== "undefined" ? window.scrollY || 0 : 0;

      // If a local overlay (e.g. WishlistModal) closed right as a forward route pushed,
      // replace that overlay entry in place so pressing Back returns cleanly underneath.
      if (currentTop && currentTop.modalIds.length > 0 && stack.length > 1) {
        const nextEntry: NavStackEntry<TSnapshot> = {
          snapshot: nextSnap,
          modalIds: [],
          scrollY: 0,
        };
        const updatedStack = [...stack];
        updatedStack[updatedStack.length - 1] = nextEntry;
        navStackRef.current = updatedStack;
        depthRef.current = updatedStack.length - 1;
        adapter?.onRestoreSnapshot(nextSnap);
        try {
          window.history.replaceState(
            {
              __vexisoStorefront: true,
              vexisoDepth: depthRef.current,
              depth: depthRef.current,
              entry: nextEntry,
            } satisfies HistoryStatePayload<TSnapshot>,
            ""
          );
        } catch {
          // ignore
        }
        if (options?.scrollTop && typeof window !== "undefined") {
          window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
        }
        return;
      }

      // Save scrollY onto the entry we are leaving before pushing the new level
      const updatedStack = stack.map((entry, idx) =>
        idx === stack.length - 1 ? { ...entry, scrollY: currentScroll } : entry
      );

      const nextEntry: NavStackEntry<TSnapshot> = {
        snapshot: nextSnap,
        modalIds: [],
        scrollY: 0,
      };
      const nextStack = [...updatedStack, nextEntry];
      navStackRef.current = nextStack;
      const nextDepth = nextStack.length - 1;
      depthRef.current = nextDepth;

      adapter?.onRestoreSnapshot(nextSnap);

      try {
        window.history.pushState(
          {
            __vexisoStorefront: true,
            vexisoDepth: nextDepth,
            depth: nextDepth,
            entry: nextEntry,
          } satisfies HistoryStatePayload<TSnapshot>,
          ""
        );
      } catch {
        // ignore restricted history frames
      }

      if (options?.scrollTop && typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      }
    },
    []
  );

  const replaceSnapshot = useCallback(
    <TSnapshot,>(nextSnap: TSnapshot, options?: { scrollTop?: boolean }) => {
      if (isHandlingPopRef.current) return;
      const stack = [...navStackRef.current];
      const top = stack[stack.length - 1];
      const nextEntry: NavStackEntry<TSnapshot> = {
        snapshot: nextSnap,
        modalIds: [],
        scrollY: top?.scrollY || 0,
      };
      if (stack.length > 0) {
        stack[stack.length - 1] = nextEntry;
      } else {
        stack.push(nextEntry);
      }
      navStackRef.current = stack;
      depthRef.current = Math.max(0, stack.length - 1);
      adapterRef.current?.onRestoreSnapshot(nextSnap);

      try {
        window.history.replaceState(
          {
            __vexisoStorefront: true,
            vexisoDepth: depthRef.current,
            depth: depthRef.current,
            entry: nextEntry,
          } satisfies HistoryStatePayload<TSnapshot>,
          ""
        );
      } catch {
        // ignore
      }

      if (options?.scrollTop && typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      }
    },
    []
  );

  const clearToRoot = useCallback(
    <TSnapshot,>(
      targetRoot: TSnapshot,
      options?: { scrollTop?: boolean; urlUpdater?: (url: URL) => boolean }
    ) => {
      const depth = depthRef.current;
      if (depth > 0 && typeof window !== "undefined") {
        pendingRootRedirectRef.current = {
          snapshot: targetRoot,
          scrollTop: options?.scrollTop,
        };
        if (rootRedirectTimerRef.current) {
          window.clearTimeout(rootRedirectTimerRef.current);
        }
        rootRedirectTimerRef.current = window.setTimeout(() => {
          const pending = pendingRootRedirectRef.current;
          if (!pending) return;
          pendingRootRedirectRef.current = null;
          rootRedirectTimerRef.current = null;
          commitRootAtDepthZero(
            pending.snapshot as TSnapshot,
            pending.scrollTop,
            options?.urlUpdater
          );
        }, 180);

        try {
          window.history.go(-depth);
          return;
        } catch {
          if (rootRedirectTimerRef.current) {
            window.clearTimeout(rootRedirectTimerRef.current);
            rootRedirectTimerRef.current = null;
          }
          pendingRootRedirectRef.current = null;
        }
      }

      commitRootAtDepthZero(targetRoot, options?.scrollTop, options?.urlUpdater);
    },
    [commitRootAtDepthZero]
  );

  const pushDeepLinkPair = useCallback(
    <TSnapshot,>(
      rootSnap: TSnapshot,
      deepLinkSnap: TSnapshot,
      rootUrl: string,
      deepLinkUrl: string
    ) => {
      const rootEntry: NavStackEntry<TSnapshot> = {
        snapshot: rootSnap,
        modalIds: [],
        scrollY: 0,
      };
      const deepEntry: NavStackEntry<TSnapshot> = {
        snapshot: deepLinkSnap,
        modalIds: [],
        scrollY: 0,
      };

      try {
        window.history.replaceState(
          {
            __vexisoStorefront: true,
            vexisoDepth: 0,
            depth: 0,
            entry: rootEntry,
          } satisfies HistoryStatePayload<TSnapshot>,
          "",
          rootUrl
        );
        window.history.pushState(
          {
            __vexisoStorefront: true,
            vexisoDepth: 1,
            depth: 1,
            entry: deepEntry,
          } satisfies HistoryStatePayload<TSnapshot>,
          "",
          deepLinkUrl
        );
        navStackRef.current = [rootEntry, deepEntry];
        depthRef.current = 1;
      } catch {
        navStackRef.current = [deepEntry];
        depthRef.current = 0;
      }

      adapterRef.current?.onRestoreSnapshot(deepLinkSnap);
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      }
    },
    []
  );

  const registerModalLayer = useCallback(
    (layerId: string, onClose: () => void) => {
      modalClosersRef.current.set(layerId, onClose);
    },
    []
  );

  const unregisterModalLayer = useCallback((layerId: string) => {
    modalClosersRef.current.delete(layerId);
  }, []);

  const pushModalLayer = useCallback((layerId: string) => {
    if (isHandlingPopRef.current) return;

    const stack = navStackRef.current;
    const baseEntry: NavStackEntry<unknown> =
      stack[stack.length - 1] || {
        snapshot: adapterRef.current?.getCurrentSnapshot(),
        modalIds: [],
        scrollY: typeof window !== "undefined" ? window.scrollY || 0 : 0,
      };

    if (baseEntry.modalIds.includes(layerId)) return;

    const currentScroll =
      typeof window !== "undefined" ? window.scrollY || 0 : 0;

    const updatedStack =
      stack.length > 0
        ? stack.map((entry, idx) =>
            idx === stack.length - 1
              ? { ...entry, scrollY: currentScroll }
              : entry
          )
        : [{ ...baseEntry, scrollY: currentScroll }];

    const nextEntry: NavStackEntry<unknown> = {
      snapshot:
        adapterRef.current?.getCurrentSnapshot() ?? baseEntry.snapshot,
      modalIds: [...baseEntry.modalIds, layerId],
      scrollY: currentScroll,
    };

    const nextStack = [...updatedStack, nextEntry];
    navStackRef.current = nextStack;
    const nextDepth = nextStack.length - 1;
    depthRef.current = nextDepth;

    try {
      window.history.pushState(
        {
          __vexisoStorefront: true,
          vexisoDepth: nextDepth,
          depth: nextDepth,
          entry: nextEntry,
        } satisfies HistoryStatePayload,
        ""
      );
    } catch {
      // ignore
    }
  }, []);

  const goBack = useCallback(() => {
    const stack = navStackRef.current;
    if (depthRef.current > 0 && typeof window !== "undefined") {
      if (backFallbackTimerRef.current) {
        window.clearTimeout(backFallbackTimerRef.current);
      }
      const expectedDepthAfterPop = depthRef.current - 1;
      backFallbackTimerRef.current = window.setTimeout(() => {
        backFallbackTimerRef.current = null;
        // Fallback only if browser sandbox suppressed popstate completely
        if (depthRef.current > expectedDepthAfterPop) {
          const leaving = navStackRef.current[navStackRef.current.length - 1];
          const nextStack = navStackRef.current.slice(
            0,
            Math.max(1, navStackRef.current.length - 1)
          );
          const target = nextStack[nextStack.length - 1];
          navStackRef.current = nextStack;
          if (target) {
            applyPopToTarget(leaving, target, nextStack.length - 1);
          }
        }
      }, 180);

      try {
        window.history.back();
        return;
      } catch {
        if (backFallbackTimerRef.current) {
          window.clearTimeout(backFallbackTimerRef.current);
          backFallbackTimerRef.current = null;
        }
      }
    }

    // Fallback at depth 0: close any stray local modal if somehow open
    const top = stack[stack.length - 1];
    if (top && top.modalIds.length > 0) {
      const topModalId = top.modalIds[top.modalIds.length - 1];
      const nextModals = top.modalIds.slice(0, -1);
      navStackRef.current = [
        ...stack.slice(0, -1),
        { ...top, modalIds: nextModals },
      ];
      modalClosersRef.current.get(topModalId)?.();
    }
  }, [applyPopToTarget]);

  const closeModalLayer = useCallback(
    (layerId: string) => {
      if (isHandlingPopRef.current) return;
      const stack = navStackRef.current;
      const top = stack[stack.length - 1];

      if (
        depthRef.current > 0 &&
        top &&
        top.modalIds.includes(layerId)
      ) {
        goBack();
        return;
      }

      // Layer wasn't pushed onto history (e.g., landing page fallback / restricted frame)
      if (top && top.modalIds.includes(layerId)) {
        navStackRef.current = [
          ...stack.slice(0, -1),
          { ...top, modalIds: top.modalIds.filter((id) => id !== layerId) },
        ];
      }
      modalClosersRef.current.get(layerId)?.();
    },
    [goBack]
  );

  const clearAllModalLayers = useCallback(() => {
    const stack = navStackRef.current;
    const top = stack[stack.length - 1];
    if (top && top.modalIds.length > 0) {
      [...top.modalIds].reverse().forEach((id) => {
        modalClosersRef.current.get(id)?.();
      });
      navStackRef.current = [
        ...stack.slice(0, -1),
        { ...top, modalIds: [] },
      ];
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handlePopState = (event: PopStateEvent) => {
      if (backFallbackTimerRef.current) {
        window.clearTimeout(backFallbackTimerRef.current);
        backFallbackTimerRef.current = null;
      }

      const state = event.state;
      const pending = pendingRootRedirectRef.current;

      if (pending) {
        const d =
          state && typeof state.vexisoDepth === "number"
            ? state.vexisoDepth
            : state && typeof state.depth === "number"
            ? state.depth
            : 0;
        if (d === 0) {
          pendingRootRedirectRef.current = null;
          if (rootRedirectTimerRef.current) {
            window.clearTimeout(rootRedirectTimerRef.current);
            rootRedirectTimerRef.current = null;
          }
          commitRootAtDepthZero(pending.snapshot, pending.scrollTop);
          return;
        }
      }

      if (!isStorefrontHistoryState(state)) {
        return;
      }

      const targetDepth =
        typeof state.vexisoDepth === "number"
          ? Math.max(0, state.vexisoDepth)
          : typeof state.depth === "number"
          ? Math.max(0, state.depth)
          : 0;

      const leavingEntry =
        navStackRef.current[navStackRef.current.length - 1];

      let targetEntry: NavStackEntry<unknown>;
      if (navStackRef.current.length > targetDepth) {
        targetEntry = navStackRef.current[targetDepth];
        // Prefer state.entry snapshot when returning to a depth where cache existed
        if (state.entry?.snapshot !== undefined) {
          targetEntry = {
            ...targetEntry,
            snapshot: state.entry.snapshot,
            modalIds: Array.isArray(state.entry.modalIds)
              ? state.entry.modalIds
              : targetEntry.modalIds,
          };
        }
        navStackRef.current = [
          ...navStackRef.current.slice(0, targetDepth),
          targetEntry,
        ];
      } else {
        targetEntry = {
          snapshot: state.entry.snapshot,
          modalIds: Array.isArray(state.entry.modalIds)
            ? state.entry.modalIds
            : [],
          scrollY: state.entry.scrollY || 0,
        };
        navStackRef.current = [...navStackRef.current, targetEntry];
      }

      applyPopToTarget(leavingEntry, targetEntry, targetDepth);
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      if (rootRedirectTimerRef.current) {
        window.clearTimeout(rootRedirectTimerRef.current);
      }
      if (backFallbackTimerRef.current) {
        window.clearTimeout(backFallbackTimerRef.current);
      }
    };
  }, [applyPopToTarget, commitRootAtDepthZero]);

  const value = useMemo<NavigationStackContextValue>(
    () => ({
      goBack,
      isHandlingPopRef,
      getStackDepth,
      setSnapshotAdapter,
      initRoot,
      commitRootAtDepthZero,
      pushSnapshot,
      replaceSnapshot,
      clearToRoot,
      pushDeepLinkPair,
      registerModalLayer,
      unregisterModalLayer,
      pushModalLayer,
      closeModalLayer,
      clearAllModalLayers,
    }),
    [
      goBack,
      getStackDepth,
      setSnapshotAdapter,
      initRoot,
      commitRootAtDepthZero,
      pushSnapshot,
      replaceSnapshot,
      clearToRoot,
      pushDeepLinkPair,
      registerModalLayer,
      unregisterModalLayer,
      pushModalLayer,
      closeModalLayer,
      clearAllModalLayers,
    ]
  );

  return (
    <NavigationStackContext.Provider value={value}>
      {children}
    </NavigationStackContext.Provider>
  );
}

export function useNavigationStack(): NavigationStackContextValue | null {
  return useContext(NavigationStackContext);
}

/**
 * Registers a local modal/sheet/sub-view layer on top of the active NavigationStack.
 * - Opening (`isOpen: true`) pushes a single history entry with `layerId`.
 * - Closing via `closeLayer()` calls `goBack()` -> pops 1 level via `window.history.back()`.
 * - Hardware/gesture Back button calls `popstate` -> triggers `onClose` ONLY for the popped layer.
 */
export function useModalHistoryLayer(
  layerId: string,
  isOpen: boolean,
  onClose: () => void,
  options?: { lockBodyScroll?: boolean }
) {
  const nav = useContext(NavigationStackContext);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const wasOpenRef = useRef(false);

  // Register/keep latest closer while mounted
  useEffect(() => {
    if (!nav) return;
    nav.registerModalLayer(layerId, () => onCloseRef.current());
    return () => {
      nav.unregisterModalLayer(layerId);
    };
  }, [nav, layerId]);

  // Push stack entry when opening
  useEffect(() => {
    if (!nav) {
      wasOpenRef.current = isOpen;
      return;
    }
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      if (!nav.isHandlingPopRef.current) {
        nav.pushModalLayer(layerId);
      }
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
    }
  }, [nav, layerId, isOpen]);

  // Optional body scroll lock while layer is open
  const lockBodyScroll = options?.lockBodyScroll ?? false;
  useEffect(() => {
    if (!lockBodyScroll || !isOpen || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [lockBodyScroll, isOpen]);

  const closeLayer = useCallback(() => {
    if (nav) {
      nav.closeModalLayer(layerId);
    } else {
      onCloseRef.current();
    }
  }, [nav, layerId]);

  return { closeLayer, goBack: nav ? nav.goBack : () => onCloseRef.current() };
}
