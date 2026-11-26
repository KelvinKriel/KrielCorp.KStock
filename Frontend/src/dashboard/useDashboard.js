import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";
import { useAuth } from "../Auth/useAuth.js";
import { useClients } from "../clients/useClients.js";
import { useInvoices } from "../invoices/useInvoices.js";

// the dashboard reads clients and invoices through their own hooks, and loads the stock itself
export function useDashboard() {
  const { user } = useAuth();
  const { clients } = useClients();
  const { invoices } = useInvoices();
  const [stock, setStock] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;
    supabase
      .from("stock")
      .select("name, productid, buyprice, sellprice, qty")
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setError("Dashboard: error loading stock: " + error.message);
        else setStock(data || []);
        setLoading(false);
      });
    return () => { active = false; };
  }, [user?.id]);

  return { clients, invoices, stock, loading, error };
}
