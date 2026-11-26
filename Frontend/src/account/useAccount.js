import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";
import { useAuth } from "../Auth/useAuth.js";

const TABLE = "account";

export function useAccount() {
  const { user } = useAuth();
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // the name is part of the dependencies so every copy of this hook
  // (for example the sidebar) reloads after the name is changed
  const metaName = user?.user_metadata?.name;

  useEffect(() => {
    if (!user) return;
    let active = true;
    supabase
      .from(TABLE)
      .select("*")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setError(error.message);
        else setAccount(data);
        setLoading(false);
      });
    return () => { active = false; };
  }, [user?.id, metaName]);

  // values can contain { name, email, newPassword }
  const saveAccount = async ({ name, email, newPassword }) => {
    setError("");
    setNotice("");
    if (!account) { setError("Account is still loading, try again in a moment."); return false; }
    if (newPassword && newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return false;
    }

    const messages = [];

    // the name lives in the account table
    if (name !== account.name) {
      const { data, error } = await supabase
        .from(TABLE)
        .update({ name })
        .eq("id", account.id)
        .select()
        .single();
      if (error) { setError("Could not save account: " + error.message); return false; }
      setAccount(data);
      messages.push("Name updated.");

      // keeps the name in the sidebar in step
      await supabase.auth.updateUser({ data: { name } });
    }

    // email and password belong to Supabase Auth, never to our own table
    if (email && email !== user.email) {
      const { error } = await supabase.auth.updateUser({ email });
      if (error) { setError("Could not save account: " + error.message); return false; }
      messages.push("Check your inbox to confirm the new email address.");
    }

    if (newPassword) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) { setError("Could not save account: " + error.message); return false; }
      messages.push("Password changed.");
    }

    setNotice(messages.length ? messages.join(" ") : "Nothing to update.");
    return true;
  };

  // simulated payment: calls the mark_paid() database function (see schema.sql)
  const markPaid = async () => {
    setError("");
    setNotice("");
    const { error } = await supabase.rpc("mark_paid");
    if (error) { setError("Could not process payment: " + error.message); return false; }

    const { data } = await supabase.from(TABLE).select("*").eq("id", account.id).single();
    if (data) setAccount(data);
    setNotice("Payment confirmed! Monthly subscription active.");
    return true;
  };

  return { account, loading, error, notice, saveAccount, markPaid };
}
