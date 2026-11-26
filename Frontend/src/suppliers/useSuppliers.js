import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";
import { useAuth } from "../Auth/useAuth.js";

const TABLE = "suppliers";

export function useSuppliers() {
  const { user } = useAuth();
  const [suppliers, setSuppliers] = useState([]);
  const [orders, setOrders] = useState([]); // only used for the delete warning
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;

    const load = async () => {
      const [supRes, ordRes] = await Promise.all([
        supabase.from(TABLE).select("*").order("created_at", { ascending: true }),
        supabase.from("orders").select("order_id, supplier_id")
      ]);
      if (!active) return;
      if (supRes.error) setError("Error loading suppliers: " + supRes.error.message);
      else if (ordRes.error) setError("Error loading orders: " + ordRes.error.message);
      setSuppliers(supRes.data || []);
      setOrders(ordRes.data || []);
      setLoading(false);
    };
    load();

    return () => { active = false; };
  }, [user?.id]);

  // creates the supplier, or updates it when editingId is given; returns the saved row (or null)
  const saveSupplier = async (payload, editingId) => {
    setError("");
    const query = editingId
      ? supabase.from(TABLE).update(payload).eq("id", editingId)
      : supabase.from(TABLE).insert([payload]);
    const { data, error } = await query.select().single();
    if (error) {
      setError(
        error.code === "23505"
          ? "That Supplier ID is already used. Please pick another one."
          : "Failed to save supplier: " + error.message
      );
      return null;
    }
    setSuppliers((current) =>
      editingId ? current.map((s) => (s.id === editingId ? data : s)) : [...current, data]
    );
    return data;
  };

  const deleteSupplier = async (id) => {
    setError("");
    const { error } = await supabase.from(TABLE).delete().eq("id", id);
    if (error) { setError("Failed to delete supplier: " + error.message); return false; }
    setSuppliers((current) => current.filter((s) => s.id !== id));
    return true;
  };

  // how many orders use this supplier (for the delete warning)
  const ordersUsing = (supplierId) => orders.filter((o) => o.supplier_id === supplierId).length;

  return { suppliers, loading, error, saveSupplier, deleteSupplier, ordersUsing };
}
