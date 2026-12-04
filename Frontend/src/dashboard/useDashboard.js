import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";
import { useAuth } from "../Auth/useAuth.js";
import { useClients } from "../clients/useClients.js";
import { useInvoices } from "../invoices/useInvoices.js";

// the dashboard reads clients and invoices through their own hooks, and loads the stock and orders itself
export function useDashboard() {
  const { user } = useAuth();
  const { clients } = useClients();
  const { invoices } = useInvoices();
  const [stock, setStock] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;

    Promise.all([
      supabase.from("stock").select("name, productid, buyprice, sellprice, qty"),
      // only the columns the Expenses widget needs (not the item lists)
      supabase.from("orders").select("order_id, total, status, order_date")
    ]).then(([stockRes, ordersRes]) => {
      if (!active) return;
      const failed = stockRes.error || ordersRes.error;
      if (failed) setError("Dashboard: error loading data: " + failed.message);
      setStock(stockRes.data || []);
      setOrders(ordersRes.data || []);
      setLoading(false);
    });

    return () => { active = false; };
  }, [user?.id]);

  return { clients, invoices, stock, orders, loading, error };
}