import {
  useEffect,
  useState,
  useMemo,
  useCallback,
  useDeferredValue,
  useRef,
} from "react";
import type { Data, Inventory, Bans, Unit } from "./logic/combination";
import { consumeMaterials, getEffectiveBans } from "./logic/combination";
import {
  isGameData,
  resolveGameData,
  resolveVersionPreference,
  retainValidState,
  VERSION_MODE_KEY,
  VERSION_NOTICE_KEY,
} from "./logic/data";
import { bundledCatalog } from "./logic/bundledData";
import { getDashboardDetails } from "./logic/dashboardDetails";
import { createUnitOverlayStore } from "./logic/unitOverlays";
import { UnitOverlays } from "./components/UnitOverlays";
import { UnitGroup } from "./components/UnitGroup";
import { OptionsPanel } from "./components/OptionsPanel";
import { CapabilityFilters } from "./components/CapabilityFilters";
import { TeamStatsPanel } from "./components/TeamStatsPanel";
import {
  CAPABILITY_FILTER_STORAGE_KEY,
  CAPABILITY_VISIBLE_STORAGE_KEY,
  filterUnitsByCapabilities,
  readCapabilityFilters,
  readCapabilityVisible,
} from "./logic/capabilities";
import { RecipeTreeModal } from "./components/RecipeTreeModal";
import { useShortcuts } from "./hooks/useShortcuts";
import { ShortcutSettingsModal } from "./components/ShortcutSettingsModal";
import { NewVersionModal } from "./components/NewVersionModal";
import { STORY_BADGES_KEY, BURGESS_BADGES_KEY } from "./logic/communityRoles";
import { CommunityRolePreferencesContext } from "./logic/communityRolePreferences";
import "./index.css";
import "./App.css";

const HISTORY_LIMIT = 100;

function App() {
  const [initialLoad] = useState(() =>
    resolveVersionPreference(
      localStorage.getItem("ord_version") || "",
      localStorage.getItem(VERSION_MODE_KEY),
      localStorage.getItem("ord_custom_data"),
      bundledCatalog,
      localStorage.getItem(VERSION_NOTICE_KEY),
    ),
  );
  const [versionMode, setVersionMode] = useState(initialLoad.mode);
  const [noticeVersion, setNoticeVersion] = useState(initialLoad.noticeVersion);
  const [isHelpOpen, setIsHelpOpen] = useState(
    () => !localStorage.getItem("ord_has_seen_help"),
  );
  useEffect(() => {
    localStorage.setItem(VERSION_MODE_KEY, versionMode);
  }, [versionMode]);
  useEffect(() => {
    if (isHelpOpen) localStorage.setItem("ord_has_seen_help", "true");
  }, [isHelpOpen]);
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === VERSION_NOTICE_KEY && event.newValue === noticeVersion)
        setNoticeVersion(null);
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [noticeVersion]);
  const [data, setData] = useState<Data>(initialLoad.data);
  const [teamVisibility, setTeamVisibility] = useState<Record<string, boolean>>(
    {},
  );
  const [inventory, setInventory] = useState<Inventory>(() => {
    const saved = localStorage.getItem("ord_inventory");
    const previous = saved ? JSON.parse(saved) : {};
    return initialLoad.migrated
      ? retainValidState(initialLoad.data, previous, new Set()).inventory
      : previous;
  });
  const [bans, setBans] = useState<Bans>(() => {
    const saved = localStorage.getItem("ord_bans");
    const previous = saved
      ? new Set<string>(JSON.parse(saved))
      : new Set<string>();
    return initialLoad.migrated
      ? retainValidState(initialLoad.data, {}, previous).bans
      : previous;
  });
  const inventoryRef = useRef(inventory);
  const bansRef = useRef(bans);
  const [history, setHistory] = useState<{
    past: Array<{ inventory: Inventory; bans: Bans }>;
    future: Array<{ inventory: Inventory; bans: Bans }>;
  }>({ past: [], future: [] });

  const rememberCurrentState = useCallback(() => {
    const snapshot = {
      inventory: inventoryRef.current,
      bans: new Set(bansRef.current),
    };
    setHistory((current) => ({
      past: [...current.past, snapshot].slice(-HISTORY_LIMIT),
      future: [],
    }));
  }, []);

  const updateInventory = useCallback((update: (current: Inventory) => Inventory) => {
    const current = inventoryRef.current;
    const next = update(current);
    if (next === current) return;
    rememberCurrentState();
    inventoryRef.current = next;
    setInventory(next);
  }, [rememberCurrentState]);

  const updateBans = useCallback((update: (current: Bans) => Bans) => {
    const current = bansRef.current;
    const next = update(current);
    if (next === current) return;
    rememberCurrentState();
    bansRef.current = next;
    setBans(next);
  }, [rememberCurrentState]);

  const replacePlannerState = useCallback((nextInventory: Inventory, nextBans: Bans) => {
    inventoryRef.current = nextInventory;
    bansRef.current = nextBans;
    setInventory(nextInventory);
    setBans(nextBans);
    setHistory({ past: [], future: [] });
  }, []);

  const undo = useCallback(() => {
    const previous = history.past.at(-1);
    if (!previous) return;
    const current = { inventory: inventoryRef.current, bans: new Set(bansRef.current) };
    inventoryRef.current = previous.inventory;
    bansRef.current = new Set(previous.bans);
    setInventory(previous.inventory);
    setBans(new Set(previous.bans));
    setHistory((state) => ({
      past: state.past.slice(0, -1),
      future: [...state.future, current].slice(-HISTORY_LIMIT),
    }));
  }, [history.past]);

  const redo = useCallback(() => {
    const next = history.future.at(-1);
    if (!next) return;
    const current = { inventory: inventoryRef.current, bans: new Set(bansRef.current) };
    inventoryRef.current = next.inventory;
    bansRef.current = new Set(next.bans);
    setInventory(next.inventory);
    setBans(new Set(next.bans));
    setHistory((state) => ({
      past: [...state.past, current].slice(-HISTORY_LIMIT),
      future: state.future.slice(0, -1),
    }));
  }, [history.future]);

  const resetPlanner = useCallback(() => {
    replacePlannerState({}, new Set());
  }, [replacePlannerState]);
  const [isBanMode, setIsBanMode] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    return (localStorage.getItem("ord_theme") as "dark" | "light") || "dark";
  });
  const [isWispEnabled, setIsWispEnabled] = useState(() => {
    return localStorage.getItem("ord_wisp_enabled") !== "false"; // Default true
  });

  const [isTooltipEnabled, setIsTooltipEnabled] = useState(() => {
    return localStorage.getItem("ord_tooltip_enabled") === "true";
  });
  const [removeSubGroup, setRemoveSubGroup] = useState(() => {
    return localStorage.getItem("ord_remove_subgroup") === "true";
  });
  const [sortByAlphabetical, setSortByAlphabetical] = useState(() => {
    return localStorage.getItem("ord_sort_alphabetical") === "true";
  });
  const [showRecipeButtons, setShowRecipeButtons] = useState(() => {
    return localStorage.getItem("ord_show_recipe_icons") !== "false";
  });
  const [showStoryBadges, setShowStoryBadges] = useState(
    () => localStorage.getItem(STORY_BADGES_KEY) !== "false",
  );
  const [showBurgessBadges, setShowBurgessBadges] = useState(
    () => localStorage.getItem(BURGESS_BADGES_KEY) !== "false",
  );
  const communityRolePreferences = useMemo(
    () => ({ story: showStoryBadges, burgess: showBurgessBadges }),
    [showStoryBadges, showBurgessBadges],
  );
  useEffect(() => {
    localStorage.setItem(STORY_BADGES_KEY, String(showStoryBadges));
  }, [showStoryBadges]);
  useEffect(() => {
    localStorage.setItem(BURGESS_BADGES_KEY, String(showBurgessBadges));
  }, [showBurgessBadges]);
  const [isShiftPressed, setIsShiftPressed] = useState(false);
  const [overlayStore] = useState(createUnitOverlayStore);
  const [showCapabilityFilters, setShowCapabilityFilters] = useState(() =>
    readCapabilityVisible(localStorage.getItem(CAPABILITY_VISIBLE_STORAGE_KEY)),
  );
  const [capabilityFilters, setCapabilityFilters] = useState(() =>
    readCapabilityFilters(localStorage.getItem(CAPABILITY_FILTER_STORAGE_KEY)),
  );

  useEffect(() => {
    localStorage.setItem(
      CAPABILITY_FILTER_STORAGE_KEY,
      JSON.stringify(capabilityFilters),
    );
  }, [capabilityFilters]);
  useEffect(() => {
    localStorage.setItem(
      CAPABILITY_VISIBLE_STORAGE_KEY,
      JSON.stringify(showCapabilityFilters),
    );
  }, [showCapabilityFilters]);

  const [selectedUnitForTree, setSelectedUnitForTree] = useState<string | null>(
    null,
  );

  // Shortcuts Hook
  const {
    unitShortcuts,
    globalShortcuts,
    setUnitShortcut,
    setGlobalShortcut,
    removeUnitShortcut,
    removeGlobalShortcut,
    resetShortcuts,
    getUnitIdByKey,
    getActionIdByKey,
  } = useShortcuts();

  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem("ord_wisp_enabled", String(isWispEnabled));
  }, [isWispEnabled]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Shift" && !e.repeat) {
        // Resolve the actual pointer target before enabling a Shift-only tooltip.
        // A pending handoff timer must never resurrect the previous unit.
        overlayStore.synchronizeHover(
          document.querySelector<HTMLElement>(
            "main [data-unit-id]:hover, [data-unit-preview-id]:hover",
          ),
          document.querySelector<HTMLElement>("[data-tooltip-unit-id]:hover")
            ?.dataset.tooltipUnitId || null,
        );
        setIsShiftPressed(true);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Shift") {
        setIsShiftPressed(false);
        if (!isTooltipEnabled) overlayStore.clearHover();
      }
    };
    const handleBlur = () => {
      setIsShiftPressed(false);
      overlayStore.clearHover();
    };
    const handleVisibilityChange = () => {
      if (document.hidden) handleBlur();
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [overlayStore, isTooltipEnabled]);

  useEffect(() => {
    localStorage.setItem("ord_tooltip_enabled", String(isTooltipEnabled));
  }, [isTooltipEnabled]);

  useEffect(() => {
    localStorage.setItem("ord_remove_subgroup", String(removeSubGroup));
  }, [removeSubGroup]);

  useEffect(() => {
    localStorage.setItem("ord_sort_alphabetical", String(sortByAlphabetical));
  }, [sortByAlphabetical]);

  useEffect(() => {
    localStorage.setItem("ord_show_recipe_icons", String(showRecipeButtons));
  }, [showRecipeButtons]);

  const [notification, setNotification] = useState<{
    message: string;
    type: "success" | "error" | "info" | "warning";
  } | null>(() =>
    initialLoad.migrated
      ? {
          message: `Updated to ${initialLoad.version}. Inventory and bans for available units were preserved.`,
          type: "info",
        }
      : null,
  );

  const showNotification = (
    message: string,
    type: "success" | "error" | "info" | "warning" = "info",
  ) => {
    setNotification({ message, type });
  };

  // Save to localStorage
  useEffect(() => {
    localStorage.setItem("ord_inventory", JSON.stringify(inventory));
  }, [inventory]);

  useEffect(() => {
    localStorage.setItem("ord_bans", JSON.stringify(Array.from(bans)));
  }, [bans]);

  const [versions, setVersions] = useState(initialLoad.versions);
  const [currentVersion, setCurrentVersion] = useState(initialLoad.version);

  useEffect(() => {
    localStorage.setItem("ord_version", currentVersion);
  }, [currentVersion]);

  // Auto-clear notifications
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  const handleVersionChange = (ver: string) => {
    setVersionMode("manual");
    setNoticeVersion(null);
    if (ver === currentVersion) return;
    const loaded = resolveGameData(
      ver,
      localStorage.getItem("ord_custom_data"),
      bundledCatalog,
    );
    setData(loaded.data);
    setVersions(loaded.versions);
    setCurrentVersion(loaded.version);
    setSelectedUnitForTree(null);
    overlayStore.clear();
    replacePlannerState(
      retainValidState(loaded.data, inventoryRef.current, new Set()).inventory,
      retainValidState(loaded.data, {}, bansRef.current).bans,
    );
  };

  const [uiSize, setUiSize] = useState<number>(() => {
    const saved = localStorage.getItem("ord_ui_size");
    if (!saved) return 50;
    // Migrate from old string values
    if (saved === "xs") return 0;
    if (saved === "small") return 25;
    if (saved === "medium") return 50;
    if (saved === "large") return 75;
    if (saved === "xl") return 100;
    const parsed = parseInt(saved, 10);
    return isNaN(parsed) ? 50 : parsed;
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("ord_theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("ord_ui_size", String(uiSize));
    const root = document.documentElement;
    const p = uiSize / 100;
    root.style.setProperty("--config-scale", String(0.9 + 0.2 * p));

    const h = 18 + 24 * p;
    const icon = 14 + 18 * p;
    const name = 0.6 + 0.35 * p;
    const meta = 0.5 + 0.25 * p;
    const inputW = 18 + 18 * p;
    const inputH = 14 + 13 * p;

    root.style.setProperty("--unit-height", `${h}px`);
    root.style.setProperty("--unit-icon-size", `${icon}px`);
    root.style.setProperty("--unit-font-size-name", `${name}rem`);
    root.style.setProperty("--unit-font-size-meta", `${meta}rem`);
    root.style.setProperty("--unit-input-width", `${inputW}px`);
    root.style.setProperty("--unit-input-height", `${inputH}px`);
  }, [uiSize]);

  const handleExportData = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ord-data-${data.version || "custom"}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotification("Game Data exported!", "success");
  };

  const handleImportData = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const importedData = JSON.parse(e.target?.result as string);

        if (!isGameData(importedData)) {
          throw new Error("Invalid data format");
        }

        localStorage.setItem("ord_custom_data", JSON.stringify(importedData));

        if (!versions.includes("Custom")) {
          setVersions([...versions, "Custom"]);
        }
        setCurrentVersion("Custom");
        setVersionMode("manual");
        setNoticeVersion(null);
        localStorage.setItem("ord_version", "Custom");

        setData(importedData);
        setSelectedUnitForTree(null);
        overlayStore.clear();
        replacePlannerState(inventoryRef.current, bansRef.current);
        showNotification("Game Data imported!", "success");
      } catch (err) {
        console.error("Failed to import data:", err);
        showNotification("Failed to import data", "error");
      }
    };
    reader.readAsText(file);
  };

  const unitsMap = useMemo<Map<string, Unit>>(() => {
    return new Map(data.units.map((u) => [u.id, u]));
  }, [data]);

  const effectiveBans = useMemo(() => {
    return getEffectiveBans(unitsMap, bans);
  }, [unitsMap, bans]);

  const deferredInventory = useDeferredValue(inventory);
  const deferredBans = useDeferredValue(bans);
  const effectiveInventory = useMemo(
    () =>
      isWispEnabled
        ? deferredInventory
        : { ...deferredInventory, common_wisp: 0 },
    [deferredInventory, isWispEnabled],
  );
  const dashboardDetails = useMemo(
    () => getDashboardDetails(unitsMap, effectiveInventory, deferredBans),
    [unitsMap, effectiveInventory, deferredBans],
  );

  const handleUnitClick = useCallback(
    (
      unitId: string,
      isRightClick: boolean,
      isCtrlPressed: boolean,
      isAltPressed: boolean,
    ) => {
      if (!unitsMap.has(unitId)) return;
      // Handle Recipe Tree (Alt + Click)
      if (isAltPressed) {
        setSelectedUnitForTree(unitId);
        return;
      }

      // Handle Ban Mode: Toggling bans takes precedence over other interactions.
      if (isBanMode) {
        updateBans((prev) => {
          const newBans = new Set(prev);
          if (newBans.has(unitId)) {
            newBans.delete(unitId);
          } else {
            newBans.add(unitId);
          }
          return newBans;
        });
        return;
      }

      // If a unit is explicitly banned, we shouldn't be able to interact with it.
      if (effectiveBans.has(unitId)) {
        return;
      }

      if (isRightClick) {
        if (!isCtrlPressed && unitsMap.get(unitId)?.rarity === "Bonus Units") {
          showNotification(
            "Bonus units are obtained in game. Set the owned count instead.",
            "info",
          );
          return;
        }
        if (isCtrlPressed) {
          // Ctrl + Right Click: Reduce quantity and refund recipe materials
          if (!data) return;

          updateInventory((prev) => {
            const currentCount = prev[unitId] || 0;
            if (currentCount <= 0) {
              showNotification("Cannot reduce: Count is 0", "warning");
              return prev;
            }

            const newInventory = { ...prev };
            newInventory[unitId] = currentCount - 1;

            const unit = unitsMap.get(unitId);
            if (unit && unit.rarity !== "Bonus Units" && unit.recipe) {
              // Refund materials
              unit.recipe.forEach((req) => {
                newInventory[req.unitId] =
                  (newInventory[req.unitId] || 0) + req.count;
              });
              showNotification(
                `Reduced ${unit.name} and refunded materials`,
                "success",
              );
            } else {
              showNotification(`Reduced ${unit?.name || "unit"}`, "success");
            }
            return newInventory;
          });
        } else {
          // Right click: Build unit (consume materials)
          if (!data) return;

          try {
            updateInventory((prev) => {
              try {
                const newInventory = consumeMaterials(unitId, unitsMap, prev);
                return newInventory;
              } catch (e) {
                console.warn("Cannot build unit:", e);
                showNotification(
                  e instanceof Error ? e.message : "Cannot build unit",
                  "error",
                );
                return prev;
              }
            });
          } catch (e) {
            console.warn("Cannot build unit:", e);
            showNotification(
              e instanceof Error ? e.message : "Cannot build unit",
              "error",
            );
          }
        }
      } else {
        if (isCtrlPressed) {
          // Ctrl + Left Click: Simply reduce quantity without refunding
          updateInventory((prev) => {
            const newCount = Math.max(0, (prev[unitId] || 0) - 1);
            if (newCount === (prev[unitId] || 0)) {
              showNotification("Cannot reduce: Count is 0", "warning");
              return prev;
            }
            showNotification("Reduced quantity", "success");
            return {
              ...prev,
              [unitId]: newCount,
            };
          });
        } else {
          // Left click: Add unit to inventory
          updateInventory((prev) => ({
            ...prev,
            [unitId]: (prev[unitId] || 0) + 1,
          }));
        }
      }
    },
    [isBanMode, data, effectiveBans, unitsMap, updateBans, updateInventory],
  );

  // Global Shortcut Listener
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (
        isShortcutsModalOpen ||
        noticeVersion ||
        e.defaultPrevented ||
        e.isComposing
      )
        return;
      // Ignore if typing in an input
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        if ((key === "z" && e.shiftKey) || key === "y") {
          e.preventDefault();
          redo();
          return;
        }
        if (key === "z") {
          e.preventDefault();
          undo();
          return;
        }
      }

      // Check for Global Shortcuts
      const actionId = getActionIdByKey(key);
      if (actionId) {
        // Global bindings are single keys; browser/system combinations keep their behavior.
        if (e.ctrlKey || e.altKey || e.shiftKey || e.metaKey || e.repeat)
          return;
        e.preventDefault();
        switch (actionId) {
          case "TOGGLE_TOOLTIP":
            setIsTooltipEnabled((prev) => !prev);
            showNotification("Tooltip toggled", "info");
            break;
          case "TOGGLE_BAN_MODE":
            setIsBanMode((prev) => !prev);
            showNotification("Ban Mode toggled", "info");
            break;
          case "TOGGLE_WISP_MODE":
            setIsWispEnabled((prev) => !prev);
            showNotification("Wisp Mode toggled", "info");
            break;
          case "TOGGLE_TEAM_STATS": {
            const next = !(
              teamVisibility[currentVersion] ??
              localStorage.getItem(
                `ord_team_stats_visible:${currentVersion}`,
              ) !== "false"
            );
            localStorage.setItem(
              `ord_team_stats_visible:${currentVersion}`,
              String(next),
            );
            setTeamVisibility((previous) => ({
              ...previous,
              [currentVersion]: next,
            }));
            showNotification("Team Stats toggled", "info");
            break;
          }
          case "TOGGLE_FILTERS":
            overlayStore.clear();
            setShowCapabilityFilters((previous) => !previous);
            showNotification("Ability filters toggled", "info");
            break;
          case "RESET_INVENTORY":
            if (confirm("Reset inventory and bans?")) {
              resetPlanner();
              showNotification("Inventory and bans reset", "success");
            }
            break;
          // Add other global actions here
        }
        return;
      }

      // Check for Unit Shortcuts
      const unitId = getUnitIdByKey(key);
      if (unitId && unitsMap.has(unitId)) {
        // Recommendation previews only expose inspection, including while hovering their tooltip.
        const hoveredPreview = overlayStore
          .getSnapshot()
          .hovered?.anchor.closest("[data-unit-preview-id]");
        if (
          document.querySelector("[data-unit-preview-id]:hover") ||
          target.closest("[data-unit-preview-id]") ||
          (hoveredPreview &&
            document.querySelector("[data-tooltip-unit-id]:hover"))
        )
          return;
        e.preventDefault();
        // Ctrl + Key = Remove (Right Click Logic with Ctrl)
        // Key = Add (Left Click Logic)
        handleUnitClick(unitId, false, e.ctrlKey, false);
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [
    getUnitIdByKey,
    getActionIdByKey,
    handleUnitClick,
    unitsMap,
    overlayStore,
    isShortcutsModalOpen,
    noticeVersion,
    currentVersion,
    teamVisibility,
    redo,
    undo,
    resetPlanner,
  ]);

  const handleCountChange = useCallback((unitId: string, newCount: number) => {
    updateInventory((prev) => {
      const count = Math.max(0, newCount);
      if ((prev[unitId] || 0) === count) return prev;
      return { ...prev, [unitId]: count };
    });
  }, [updateInventory]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  // Memoize expensive computations
  const visibleUnits = useMemo(
    () =>
      filterUnitsByCapabilities(
        data.units,
        capabilityFilters.selected,
        capabilityFilters.mode,
      ),
    [data, capabilityFilters],
  );
  const visibleUnitIds = useMemo(
    () =>
      capabilityFilters.selected.length
        ? new Set(visibleUnits.map((unit) => unit.id))
        : undefined,
    [visibleUnits, capabilityFilters.selected.length],
  );

  const unitsByRarity = useMemo(() => {
    if (!data) return {};
    return data.rarities.reduce(
      (acc, rarity) => {
        acc[rarity] = data.units.filter((u) => u.rarity === rarity);
        return acc;
      },
      {} as Record<string, Unit[]>,
    );
  }, [data]);

  return (
    <CommunityRolePreferencesContext.Provider value={communityRolePreferences}>
      <div className="container">
        <UnitOverlays
          store={overlayStore}
          unitsMap={unitsMap}
          inventory={inventory}
          bans={bans}
          isWispEnabled={isWispEnabled}
          isTooltipEnabled={isTooltipEnabled}
          isShiftPressed={isShiftPressed}
          visibleUnitIds={visibleUnitIds}
        />
        {noticeVersion && !isHelpOpen && (
          <NewVersionModal
            currentVersion={currentVersion}
            latestVersion={noticeVersion}
            onDismiss={() => setNoticeVersion(null)}
            onUseLatest={() => handleVersionChange(noticeVersion)}
          />
        )}
        {notification && (
          <div
            style={{
              position: "fixed",
              top: "20px",
              left: "50%",
              transform: "translateX(-50%)",
              backgroundColor:
                notification.type === "success"
                  ? "rgba(76, 175, 80, 0.9)"
                  : notification.type === "error"
                    ? "rgba(244, 67, 54, 0.9)"
                    : notification.type === "warning"
                      ? "rgba(255, 152, 0, 0.9)"
                      : "rgba(33, 150, 243, 0.9)",
              color: "white",
              padding: "10px 20px",
              borderRadius: "5px",
              zIndex: 1000,
              pointerEvents: "none",
              fontWeight: "500",
              boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
            }}
          >
            {notification.message}
          </div>
        )}

        {selectedUnitForTree && (
          <RecipeTreeModal
            unitId={selectedUnitForTree}
            unitsMap={unitsMap}
            inventory={inventory}
            onClose={() => setSelectedUnitForTree(null)}
          />
        )}

        <ShortcutSettingsModal
          isOpen={isShortcutsModalOpen}
          onClose={() => setIsShortcutsModalOpen(false)}
          unitShortcuts={unitShortcuts}
          globalShortcuts={globalShortcuts}
          setUnitShortcut={setUnitShortcut}
          setGlobalShortcut={setGlobalShortcut}
          removeUnitShortcut={removeUnitShortcut}
          removeGlobalShortcut={removeGlobalShortcut}
          resetShortcuts={resetShortcuts}
          unitsMap={unitsMap}
        />

        <TeamStatsPanel
          key={currentVersion}
          dataset={currentVersion}
          units={unitsMap}
          inventory={inventory}
          bans={bans}
          allowWisp={isWispEnabled}
          visible={
            teamVisibility[currentVersion] ??
            localStorage.getItem(`ord_team_stats_visible:${currentVersion}`) !==
              "false"
          }
          onRecipe={overlayStore.showRecipe}
          onHoverChange={overlayStore.hover}
        />
        {showCapabilityFilters && (
          <CapabilityFilters
            units={data.units}
            preferences={capabilityFilters}
            resultCount={visibleUnits.length}
            onChange={(preferences) => {
              overlayStore.clear();
              setCapabilityFilters(preferences);
            }}
          />
        )}
        <main className="dashboard">
          {/* Column 1: Options + Common + Uncommon + Random */}
          <div className="column">
            <OptionsPanel
              isHelpOpen={isHelpOpen}
              onHelpOpenChange={setIsHelpOpen}
              showStoryBadges={showStoryBadges}
              showBurgessBadges={showBurgessBadges}
              onToggleStoryBadges={() =>
                setShowStoryBadges((previous) => !previous)
              }
              onToggleBurgessBadges={() =>
                setShowBurgessBadges((previous) => !previous)
              }
              globalShortcuts={globalShortcuts}
              showTeamStats={
                teamVisibility[currentVersion] ??
                localStorage.getItem(
                  `ord_team_stats_visible:${currentVersion}`,
                ) !== "false"
              }
              onToggleTeamStats={() => {
                const next = !(
                  teamVisibility[currentVersion] ??
                  localStorage.getItem(
                    `ord_team_stats_visible:${currentVersion}`,
                  ) !== "false"
                );
                localStorage.setItem(
                  `ord_team_stats_visible:${currentVersion}`,
                  String(next),
                );
                setTeamVisibility((previous) => ({
                  ...previous,
                  [currentVersion]: next,
                }));
              }}
              showCapabilityFilters={showCapabilityFilters}
              activeFilterCount={capabilityFilters.selected.length}
              onToggleFilter={() => {
                overlayStore.clear();
                setShowCapabilityFilters((previous) => !previous);
              }}
              isBanMode={isBanMode}
              onToggleBanMode={() => setIsBanMode(!isBanMode)}
              onReset={() => {
                if (confirm("Reset inventory and bans?")) {
                  resetPlanner();
                }
              }}
              theme={theme}
              onToggleTheme={toggleTheme}
              uiSize={uiSize}
              onUiSizeChange={setUiSize}
              isTooltipEnabled={isTooltipEnabled}
              onToggleTooltip={() => setIsTooltipEnabled(!isTooltipEnabled)}
              isWispEnabled={isWispEnabled}
              onToggleWisp={() => setIsWispEnabled(!isWispEnabled)}
              removeSubGroup={removeSubGroup}
              onToggleRemoveSubGroup={() => setRemoveSubGroup(!removeSubGroup)}
              sortByAlphabetical={sortByAlphabetical}
              onToggleSortByAlphabetical={() =>
                setSortByAlphabetical(!sortByAlphabetical)
              }
              showRecipeButtons={showRecipeButtons}
              onToggleRecipeButtons={() =>
                setShowRecipeButtons(!showRecipeButtons)
              }
              versions={versions}
              currentVersion={currentVersion}
              onVersionChange={handleVersionChange}
              onExport={handleExportData}
              onImport={handleImportData}
              onOpenShortcuts={() => setIsShortcutsModalOpen(true)}
              canUndo={history.past.length > 0}
              canRedo={history.future.length > 0}
              onUndo={undo}
              onRedo={redo}
            />
            {unitsByRarity["Common"] && (
              <UnitGroup
                title="Common"
                units={unitsByRarity["Common"]}
                visibleUnitIds={visibleUnitIds}
                inventory={inventory}
                effectiveBans={effectiveBans}
                onUnitClick={handleUnitClick}
                onCountChange={handleCountChange}
                removeSubGroup={removeSubGroup}
                sortByAlphabetical={false}
                showRecipeButtons={showRecipeButtons}
                unitShortcuts={unitShortcuts}
                onHoverChange={overlayStore.hover}
                onShowRecipe={overlayStore.showRecipe}
                details={dashboardDetails}
              />
            )}
            {["Uncommon", "Random", "Bonus Units"].map(
              (rarity) =>
                unitsByRarity[rarity] && (
                  <UnitGroup
                    key={rarity}
                    title={rarity}
                    units={unitsByRarity[rarity]}
                    visibleUnitIds={visibleUnitIds}
                    inventory={inventory}
                    effectiveBans={effectiveBans}
                    onUnitClick={handleUnitClick}
                    onCountChange={handleCountChange}
                    removeSubGroup={removeSubGroup}
                    sortByAlphabetical={sortByAlphabetical}
                    showRecipeButtons={showRecipeButtons}
                    unitShortcuts={unitShortcuts}
                    onHoverChange={overlayStore.hover}
                    onShowRecipe={overlayStore.showRecipe}
                    details={dashboardDetails}
                  />
                ),
            )}
          </div>

          {/* Column 2: Special + Combination Item + Other */}
          <div className="column">
            {["Special", "Combination Item", "Other"].map(
              (rarity) =>
                unitsByRarity[rarity] && (
                  <UnitGroup
                    key={rarity}
                    title={rarity}
                    units={unitsByRarity[rarity]}
                    visibleUnitIds={visibleUnitIds}
                    inventory={inventory}
                    effectiveBans={effectiveBans}
                    onUnitClick={handleUnitClick}
                    onCountChange={handleCountChange}
                    removeSubGroup={removeSubGroup}
                    sortByAlphabetical={sortByAlphabetical}
                    showRecipeButtons={showRecipeButtons}
                    unitShortcuts={unitShortcuts}
                    onHoverChange={overlayStore.hover}
                    onShowRecipe={overlayStore.showRecipe}
                    details={dashboardDetails}
                  />
                ),
            )}
          </div>

          {/* Column 3: Rare */}
          <div className="column">
            {unitsByRarity["Rare"] && (
              <UnitGroup
                title="Rare"
                units={unitsByRarity["Rare"]}
                visibleUnitIds={visibleUnitIds}
                inventory={inventory}
                effectiveBans={effectiveBans}
                onUnitClick={handleUnitClick}
                onCountChange={handleCountChange}
                removeSubGroup={removeSubGroup}
                sortByAlphabetical={sortByAlphabetical}
                showRecipeButtons={showRecipeButtons}
                unitShortcuts={unitShortcuts}
                onHoverChange={overlayStore.hover}
                onShowRecipe={overlayStore.showRecipe}
                details={dashboardDetails}
              />
            )}
          </div>

          {/* Column 4: Legendary */}
          <div className="column">
            {unitsByRarity["Legendary"] && (
              <UnitGroup
                title="Legendary"
                units={unitsByRarity["Legendary"]}
                visibleUnitIds={visibleUnitIds}
                inventory={inventory}
                effectiveBans={effectiveBans}
                onUnitClick={handleUnitClick}
                onCountChange={handleCountChange}
                subGroupBy="subGroup"
                removeSubGroup={removeSubGroup}
                sortByAlphabetical={sortByAlphabetical}
                showRecipeButtons={showRecipeButtons}
                unitShortcuts={unitShortcuts}
                onHoverChange={overlayStore.hover}
                onShowRecipe={overlayStore.showRecipe}
                details={dashboardDetails}
              />
            )}
          </div>

          {/* Column 5: Hidden + Distortion + Alternate + Seraphim */}
          <div className="column">
            {["Hidden", "Distortion", "Alternate", "Seraphim"].map(
              (rarity) =>
                unitsByRarity[rarity] && (
                  <UnitGroup
                    key={rarity}
                    title={rarity}
                    units={unitsByRarity[rarity]}
                    visibleUnitIds={visibleUnitIds}
                    inventory={inventory}
                    effectiveBans={effectiveBans}
                    onUnitClick={handleUnitClick}
                    onCountChange={handleCountChange}
                    subGroupBy={
                      rarity === "Alternate" || rarity === "Seraphim"
                        ? undefined
                        : "subGroup"
                    }
                    removeSubGroup={removeSubGroup}
                    sortByAlphabetical={sortByAlphabetical}
                    showRecipeButtons={showRecipeButtons}
                    unitShortcuts={unitShortcuts}
                    onHoverChange={overlayStore.hover}
                    onShowRecipe={overlayStore.showRecipe}
                    details={dashboardDetails}
                  />
                ),
            )}
          </div>

          {/* Column 6: Transcendence + Limited */}
          <div className="column">
            {["Transcendence", "Limited"].map(
              (rarity) =>
                unitsByRarity[rarity] && (
                  <UnitGroup
                    key={rarity}
                    title={rarity}
                    units={unitsByRarity[rarity]}
                    visibleUnitIds={visibleUnitIds}
                    inventory={inventory}
                    effectiveBans={effectiveBans}
                    onUnitClick={handleUnitClick}
                    onCountChange={handleCountChange}
                    subGroupBy="subGroup"
                    removeSubGroup={removeSubGroup}
                    sortByAlphabetical={sortByAlphabetical}
                    showRecipeButtons={showRecipeButtons}
                    unitShortcuts={unitShortcuts}
                    onHoverChange={overlayStore.hover}
                    onShowRecipe={overlayStore.showRecipe}
                    details={dashboardDetails}
                  />
                ),
            )}
          </div>

          {/* Column 7: Immortal + Eternal + Mystic */}
          <div className="column">
            {["Immortal", "Eternal", "Mystic"].map(
              (rarity) =>
                unitsByRarity[rarity] && (
                  <UnitGroup
                    key={rarity}
                    title={rarity}
                    units={unitsByRarity[rarity]}
                    visibleUnitIds={visibleUnitIds}
                    inventory={inventory}
                    effectiveBans={effectiveBans}
                    onUnitClick={handleUnitClick}
                    onCountChange={handleCountChange}
                    subGroupBy="subGroup"
                    removeSubGroup={removeSubGroup}
                    sortByAlphabetical={sortByAlphabetical}
                    showRecipeButtons={showRecipeButtons}
                    unitShortcuts={unitShortcuts}
                    onHoverChange={overlayStore.hover}
                    onShowRecipe={overlayStore.showRecipe}
                    details={dashboardDetails}
                  />
                ),
            )}
          </div>
        </main>
      </div>
    </CommunityRolePreferencesContext.Provider>
  );
}

export default App;
