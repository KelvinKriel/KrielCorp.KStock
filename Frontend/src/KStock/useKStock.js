import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";
import { useAuth } from "../Auth/useAuth.js";
import { useAccount } from "../account/useAccount.js";
import { useSettings } from "../settings/useSettings.js";

const SYNC_EVERY_MS = 30000;

// everything the main window (sidebar + tabs) needs from the database
export function useKStock() {
  const { user, signOut } = useAuth();
  const { account } = useAccount();
  const appSettings = useSettings();   // shared with every screen through AppSettingsContext
  const [isSynced, setIsSynced] = useState(false);

  // pings the database every 30 seconds for the sidebar's "Synced / Offline" light
  useEffect(() => {
    if (!user) return;

    const checkSync = async () => {
      const { error } = await supabase.from("account").select("id").eq("id", user.id).limit(1);
      setIsSynced(!error);
    };

    checkSync();
    const interval = setInterval(checkSync, SYNC_EVERY_MS);
    return () => clearInterval(interval);
  }, [user?.id]);

  // only used if you add an 'email' tab later: marks emails as read
  const markEmailsRead = async () => {
    await supabase.from("emails").update({ is_read: true }).eq("is_read", false);
  };

  return { user, account, appSettings, isSynced, signOut, markEmailsRead };
}
