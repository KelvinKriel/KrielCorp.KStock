import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";
import { useAuth } from "../Auth/useAuth.js";

const TABLE = "orders";

// "R120.50" -> 120.5
const toNum = (v) => {
  const n = parseFloat(String(v ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

export function useOrders() {
  const { user } = useAuth();
  const [suppliers, setSuppliers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [stockList, setStockList] = useState([]);
  const [accountName, setAccountName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;

    const load = async () => {
      const [supRes, ordRes, stockRes, accRes] = await Promise.all([
        supabase.from("suppliers").select("*").order("created_at", { ascending: true }),
        supabase.from(TABLE).select("*").order("created_at", { ascending: true }),
        supabase.from("stock").select("name, productid, buyprice"),
        supabase.from("account").select("name").maybeSingle()
      ]);
      if (!active) return;

      const failed = supRes.error || ordRes.error || stockRes.error;
      if (failed) setError("Error loading orders: " + failed.message);

      setSuppliers(supRes.data || []);
      setOrders(ordRes.data || []);
      setAccountName(accRes.data?.name || "");
      setStockList(
        (stockRes.data || [])
          .filter((s) => s.productid)
          .map((s) => ({ productid: s.productid, name: s.name || "", unit_cost: toNum(s.buyprice) }))
      );
      setLoading(false);
    };
    load();

    return () => { active = false; };
  }, [user?.id]);

  // creates the order, or updates it when editingId is given; returns the saved row (or null)
  const saveOrder = async (payload, editingId) => {
    setError("");
    const query = editingId
      ? supabase.from(TABLE).update(payload).eq("id", editingId)
      : supabase.from(TABLE).insert([payload]);
    const { data, error } = await query.select().single();
    if (error) {
      setError(
        error.code === "23505"
          ? "That Order ID is already used. Please pick another one."
          : "Failed to save order: " + error.message
      );
      return null;
    }
    setOrders((current) =>
      editingId ? current.map((o) => (o.id === editingId ? data : o)) : [...current, data]
    );
    return data;
  };

  const deleteOrder = async (id) => {
    setError("");
    const { error } = await supabase.from(TABLE).delete().eq("id", id);
    if (error) { setError("Failed to delete order: " + error.message); return false; }
    setOrders((current) => current.filter((o) => o.id !== id));
    return true;
  };

  return { suppliers, orders, stockList, accountName, loading, error, saveOrder, deleteOrder };
}
