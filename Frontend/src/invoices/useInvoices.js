import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";
import { useAuth } from "../Auth/useAuth.js";

const TABLE = "invoices";

// withStock: true also loads the stock list used by the "add item" drop-down
export function useInvoices({ withStock = false } = {}) {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState([]);
  const [stockList, setStockList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;

    const load = async () => {
      const [invRes, stockRes] = await Promise.all([
        supabase.from(TABLE).select("*").order("created_at", { ascending: true }),
        withStock
          ? supabase.from("stock").select("productid, name, sellprice")
          : Promise.resolve({ data: [], error: null })
      ]);
      if (!active) return;

      if (invRes.error) setError(invRes.error.message);
      else setInvoices(invRes.data || []);

      if (stockRes.error) setError("Error loading stock list: " + stockRes.error.message);
      else {
        setStockList(
          (stockRes.data || []).map((item) => ({
            productId: item.productid || "",
            productName: item.name || "",
            price: parseFloat(item.sellprice ? item.sellprice.replace(/[^\d.]/g, "") : 0) || 0
          }))
        );
      }
      setLoading(false);
    };
    load();

    return () => { active = false; };
  }, [user?.id, withStock]);

  // creates the invoice, or updates it when editingId is given; returns the saved row (or null)
  const saveInvoice = async (invoiceData, editingId) => {
    setError("");
    const query = editingId
      ? supabase.from(TABLE).update(invoiceData).eq("id", editingId)
      : supabase.from(TABLE).insert([invoiceData]);
    const { data, error } = await query.select().single();
    if (error) {
      setError(`Failed to ${editingId ? "update" : "save"} invoice: ` + error.message);
      return null;
    }
    setInvoices((current) =>
      editingId ? current.map((i) => (i.id === editingId ? data : i)) : [...current, data]
    );
    return data;
  };

  const deleteInvoice = async (id) => {
    setError("");
    const { error } = await supabase.from(TABLE).delete().eq("id", id);
    if (error) { setError("Failed to delete invoice: " + error.message); return false; }
    setInvoices((current) => current.filter((i) => i.id !== id));
    return true;
  };

  return { invoices, stockList, loading, error, saveInvoice, deleteInvoice };
}
