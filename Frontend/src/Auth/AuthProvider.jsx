import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";
import { AuthContext } from "./useAuth.js";

// Wrap the whole app in this once (see main.jsx).
// Every other file reads it with useAuth().
export default function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // read the current session on load, then listen for sign-in / sign-out
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, newSession) => setSession(newSession)
    );

    return () => subscription.unsubscribe();
  }, []);

  // remembers the email so the sign-in box is pre-filled next time
  useEffect(() => {
    if (!session?.user?.email) return;
    try {
      localStorage.setItem("userEmail", session.user.email);
    } catch {
      /* storage can be blocked; not important */
    }
  }, [session]);

  const signIn = async (email, password) => {
    setError("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError(
        error.message.toLowerCase().includes("not confirmed")
          ? "Please confirm your email first. Check your inbox for the confirmation link."
          : "Failed to sign in: " + error.message
      );
      return false;
    }
    return true;
  };

  // returns "signed-in", "confirm-email", "already-registered", or null when it failed
  const signUp = async ({ name, email, password }) => {
    setError("");
    // the name travels as metadata; a database trigger copies it into the account table
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name: name || "" } }
    });
    if (error) {
      setError("Could not complete sign-up: " + error.message);
      return null;
    }

    // Supabase returns a user with no identities when the email is already registered
    if (data.user?.identities?.length === 0) return "already-registered";

    // email confirmation is on: there is no session until the link is clicked
    if (!data.session) return "confirm-email";

    return "signed-in";
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const value = {
    user: session?.user ?? null,
    session,
    loading,
    error,
    signIn,
    signUp,
    signOut
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
