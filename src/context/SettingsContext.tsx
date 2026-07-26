import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";

import { loadSettings, saveSettingsToFirebase } from "../lib/firebase";
import { getSettings as getLocalSettings, saveSettings as saveLocalSettings } from "../data/store";
import type { AdminSettings } from "../types";

type SettingsContextType = {
  settings: AdminSettings;
  setSettings: React.Dispatch<React.SetStateAction<AdminSettings>>;
  save: () => Promise<void>;
  loading: boolean;
  saveError: string | null;
};

const SettingsContext = createContext<SettingsContextType | null>(null);

export function SettingsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [settings, setSettings] = useState(getLocalSettings());
  const [loading, setLoading] = useState(true);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      try {
        const data = await loadSettings();

        if (data) {
          setSettings((prev) => ({
            ...prev,
            ...data,
            // deep-merge shippingPrices so we never lose wilaya defaults
            // that may not exist yet in the Firebase document
            shippingPrices: {
              ...prev.shippingPrices,
              ...(data.shippingPrices || {}),
            },
          }));
        }
      } catch (err) {
        console.error("Failed to load settings from Firebase:", err);
      } finally {
        setLoading(false);
      }
    }

    init();
  }, []);

  async function save() {
    setSaveError(null);
    try {
      // cache locally first so the current tab/browser is always up to date
      saveLocalSettings(settings);
      await saveSettingsToFirebase(settings);
    } catch (err) {
      console.error("Failed to save settings to Firebase:", err);
      setSaveError("تعذّر حفظ الإعدادات في Firebase. تحقق من اتصالك بالإنترنت وحاول مجدداً.");
      throw err;
    }
  }

  return (
    <SettingsContext.Provider
      value={{
        settings,
        setSettings,
        save,
        loading,
        saveError,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);

  if (!ctx) {
    throw new Error("SettingsProvider missing");
  }

  return ctx;
}
