import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";
import { useAuth } from "../Auth/useAuth.js";
import { clientFromDb, clientToDb } from "../dbMappers";

const TABLE = "clients";

// turns a database error into a message for the screen
const saveMessage = (error) =>
  "Failed to save client: " +
  error.message +
  (error.code === "42501"
    ? " (The database refused this row. Run the latest schema.sql in Supabase, then sign out and sign in again.)"
    : "");

export function useClients() {
  const { user } = useAuth();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;
    supabase
      .from(TABLE)
      .select("*")
      .order("created_at", { ascending: true })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setError(error.message);
        else setClients((data || []).map(clientFromDb));
        setLoading(false);
      });
    return () => { active = false; };
  }, [user?.id]);

  // user_id is filled in by the database (default auth.uid())
  const addClient = async (client) => {
    setError("");
    const { data, error } = await supabase
      .from(TABLE)
      .insert([clientToDb(client)])
      .select()
      .single();
    if (error) { setError(saveMessage(error)); return false; }
    setClients((current) => [...current, clientFromDb(data)]);
    return true;
  };

  const updateClient = async (dbId, client) => {
    setError("");
    const { data, error } = await supabase
      .from(TABLE)
      .update(clientToDb(client))
      .eq("id", dbId)
      .select()
      .single();
    if (error) { setError(saveMessage(error)); return false; }
    setClients((current) => current.map((c) => (c.dbId === dbId ? clientFromDb(data) : c)));
    return true;
  };

  const deleteClient = async (dbId) => {
    setError("");
    const { error } = await supabase.from(TABLE).delete().eq("id", dbId);
    if (error) { setError("Failed to delete client: " + error.message); return false; }
    setClients((current) => current.filter((c) => c.dbId !== dbId));
    return true;
  };

  return { clients, loading, error, addClient, updateClient, deleteClient };
}
