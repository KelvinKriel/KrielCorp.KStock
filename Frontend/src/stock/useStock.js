import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";
import { useAuth } from "../Auth/useAuth.js";
import { stockFromDb, stockToDb } from "../dbMappers";

const TABLE = "stock";

export function useStock() {
  const { user } = useAuth();
  const [stock, setStock] = useState([]);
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
        if (error) setError("Error fetching stock from database: " + error.message);
        else setStock((data || []).map(stockFromDb));
        setLoading(false);
      });
    return () => { active = false; };
  }, [user?.id]);

  const addStock = async (item) => {
    setError("");
    const { data, error } = await supabase
      .from(TABLE)
      .insert([stockToDb(item)])
      .select()
      .single();
    if (error) { setError("Failed to save stock item: " + error.message); return false; }
    setStock((current) => [...current, stockFromDb(data)]);
    return true;
  };

  const updateStock = async (dbId, item) => {
    setError("");
    const { data, error } = await supabase
      .from(TABLE)
      .update(stockToDb(item))
      .eq("id", dbId)
      .select()
      .single();
    if (error) { setError("Failed to save stock item: " + error.message); return false; }
    setStock((current) => current.map((s) => (s.dbId === dbId ? stockFromDb(data) : s)));
    return true;
  };

  const deleteStock = async (dbId) => {
    setError("");
    const { error } = await supabase.from(TABLE).delete().eq("id", dbId);
    if (error) { setError("Failed to delete stock item: " + error.message); return false; }
    setStock((current) => current.filter((s) => s.dbId !== dbId));
    return true;
  };

  return { stock, loading, error, addStock, updateStock, deleteStock };
}
