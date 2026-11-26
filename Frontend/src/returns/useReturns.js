import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";
import { useAuth } from "../Auth/useAuth.js";

const TABLE = "returns";

export function useReturns() {
  const { user } = useAuth();
  const [returns, setReturns] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [clients, setClients] = useState([]); // { name, client_id }
  const [stockIds, setStockIds] = useState([]); // product IDs that exist in this user's stock
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;

    const load = async () => {
      const [retRes, stockRes, invRes, clientRes] = await Promise.all([
        supabase.from(TABLE).select("*").order("created_at", { ascending: true }),
        supabase.from("stock").select("productid"),
        supabase.from("invoices").select("*").order("created_at", { ascending: true }),
        supabase.from("clients").select("name, client_id")
      ]);
      if (!active) return;

      const failed = retRes.error || stockRes.error || invRes.error || clientRes.error;
      if (failed) setError("Error loading returns: " + failed.message);

      setReturns(retRes.data || []);
      setStockIds((stockRes.data || []).map((s) => s.productid).filter(Boolean));
      setInvoices(invRes.data || []);
      setClients(clientRes.data || []);
      setLoading(false);
    };
    load();

    return () => { active = false; };
  }, [user?.id]);

  // creates the return, or updates it when editingId is given; returns the saved row (or null)
  const saveReturn = async (payload, editingId) => {
    setError("");
    const query = editingId
      ? supabase.from(TABLE).update(payload).eq("id", editingId)
      : supabase.from(TABLE).insert([payload]);
    const { data, error } = await query.select().single();
    if (error) {
      setError(
        error.code === "23505"
          ? "That Return ID is already used. Please pick another one."
          : "Failed to save return: " + error.message
      );
      return null;
    }
    setReturns((current) =>
      editingId ? current.map((r) => (r.id === editingId ? data : r)) : [...current, data]
    );
    return data;
  };

  const deleteReturn = async (id) => {
    setError("");
    const { error } = await supabase.from(TABLE).delete().eq("id", id);
    if (error) { setError("Failed to delete return: " + error.message); return false; }
    setReturns((current) => current.filter((r) => r.id !== id));
    return true;
  };

  return { returns, invoices, clients, stockIds, loading, error, saveReturn, deleteReturn };
}
