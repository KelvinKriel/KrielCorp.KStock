import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";
import { useAuth } from "../Auth/useAuth.js";
import { DEFAULT_APP_SETTINGS } from "./settingsContext";

const TABLE = "settings";
const COLUMNS = "currency, profitmargin, stock_threshold";

// tables that hold this user's data (account is never exported, imported or wiped)
const DATA_TABLES = ["clients", "stock", "invoices", "emails", "settings"];

// KStock.jsx calls this once and shares the result through AppSettingsContext
export function useSettings() {
  const { user } = useAuth();
  const [settings, setSettings] = useState(DEFAULT_APP_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;
    supabase
      .from(TABLE)
      .select(COLUMNS)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setError(error.message);
        else setSettings({ ...DEFAULT_APP_SETTINGS, ...(data || {}) });
        setLoading(false);
      });
    return () => { active = false; };
  }, [user?.id]);

  // next can contain { currency, profitmargin, stock_threshold }
  const saveSettings = async (next) => {
    setError("");
    const { error } = await supabase
      .from(TABLE)
      .upsert({ user_id: user.id, ...next }, { onConflict: "user_id" });
    if (error) { setError("Failed to save settings: " + error.message); return false; }
    setSettings((current) => ({ ...current, ...next }));
    return true;
  };

  // returns every table's rows as one object (the screen turns it into a file), or null on failure
  const exportData = async () => {
    setError("");
    const exported = {};
    for (const table of DATA_TABLES) {
      const { data, error } = await supabase.from(table).select("*");
      if (error) { setError("Failed to export data: " + error.message); return null; }
      exported[table] = data || [];
    }
    return exported;
  };

  // parsed is the object that exportData() produced earlier
  const importData = async (parsed) => {
    setError("");
    for (const table of DATA_TABLES) {
      const rows = parsed[table];
      if (!Array.isArray(rows) || rows.length === 0) continue;

      // drop ids/timestamps so the database issues fresh ones for this user
      const cleaned = rows.map(({ id, user_id, created_at, ...rest }) => ({ ...rest, user_id: user.id }));

      const { error } =
        table === "settings"
          ? await supabase.from(table).upsert(cleaned, { onConflict: "user_id" })
          : await supabase.from(table).insert(cleaned);
      if (error) { setError("Error importing file: " + error.message); return false; }
    }
    return true;
  };

  const deleteAllData = async () => {
    setError("");
    for (const table of DATA_TABLES) {
      const { error } = await supabase.from(table).delete().eq("user_id", user.id);
      if (error) { setError("Failed to delete data: " + error.message); return false; }
    }
    setSettings(DEFAULT_APP_SETTINGS);
    return true;
  };

  return { settings, loading, error, saveSettings, exportData, importData, deleteAllData };
}
