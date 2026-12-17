"use client";

import { useCallback, useEffect, useState } from "react";
import type { CollageConfig } from "~/lib/collage/config";
import {
  EMPTY_TEMPLATE_PREFS,
  addStylePresetPref,
  readTemplatePrefs,
  recordRecentTemplate,
  removeStylePresetPref,
  toggleFavoritePref,
  writeTemplatePrefs,
  type TemplatePrefs,
} from "~/lib/collage/template-prefs";

/** LocalStorage-backed template favorites, recents and saved style presets. */
export function useTemplatePrefs() {
  const [prefs, setPrefs] = useState<TemplatePrefs>(EMPTY_TEMPLATE_PREFS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setPrefs(readTemplatePrefs());
    setLoaded(true);
  }, []);

  const update = useCallback(
    (updater: (prev: TemplatePrefs) => TemplatePrefs) => {
      setPrefs((prev) => {
        const next = updater(prev);
        writeTemplatePrefs(next);
        return next;
      });
    },
    [],
  );

  const toggleFavorite = useCallback(
    (templateId: string) => {
      update((prev) => toggleFavoritePref(prev, templateId));
    },
    [update],
  );

  const recordRecent = useCallback(
    (templateId: string) => {
      update((prev) => recordRecentTemplate(prev, templateId));
    },
    [update],
  );

  const addStylePreset = useCallback(
    (name: string, config: CollageConfig) => {
      update((prev) => addStylePresetPref(prev, name, config).prefs);
    },
    [update],
  );

  const removeStylePreset = useCallback(
    (presetId: string) => {
      update((prev) => removeStylePresetPref(prev, presetId));
    },
    [update],
  );

  return {
    prefs,
    loaded,
    toggleFavorite,
    recordRecent,
    addStylePreset,
    removeStylePreset,
  };
}
