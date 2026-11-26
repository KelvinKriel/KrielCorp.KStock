import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";
import { useAuth } from "../Auth/useAuth.js";

const TABLE = "supplier_invoices";
const BUCKET = "supplier-invoices"; // private Storage bucket created by schema.sql

const pad = (n) => String(n).padStart(2, "0");
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const safeName = (name) => String(name).replace(/[^\w.\-]+/g, "_");

export function useSupplierInvoices() {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;

    const load = async () => {
      const [invRes, supRes, ordRes] = await Promise.all([
        supabase.from(TABLE).select("*").order("created_at", { ascending: true }),
        supabase.from("suppliers").select("supplier_id, supplier_name, status"),
        supabase.from("orders").select("order_id, supplier_id, total")
      ]);
      if (!active) return;

      const failed = invRes.error || supRes.error || ordRes.error;
      if (failed) setError("Error loading supplier invoices: " + failed.message);

      setInvoices(invRes.data || []);
      setSuppliers(supRes.data || []);
      setOrders(ordRes.data || []);
      setLoading(false);
    };
    load();

    return () => { active = false; };
  }, [user?.id]);

  // payload has the form fields; file is an optional new upload; editingId is the row being edited.
  // Returns the saved row, or null when something failed.
  const saveInvoice = async (payload, file, editingId) => {
    setError("");
    const editingRow = invoices.find((i) => i.id === editingId) || null;
    let uploadedPath = null;

    try {
      let file_path = editingRow?.file_path ?? null;
      let file_name = editingRow?.file_name ?? null;

      if (file) {
        if (!user) throw new Error("You are not signed in.");
        // Files go in a folder named after the user, which is what the Storage policies check
        const path = `${user.id}/${Date.now()}-${safeName(file.name)}`;
        const { error: uploadError } = await supabase.storage
          .from(BUCKET)
          .upload(path, file, { contentType: file.type || undefined, upsert: false });
        if (uploadError) throw uploadError;
        uploadedPath = path;
        file_path = path;
        file_name = file.name;
      }

      const row = { ...payload, file_path, file_name };
      const query = editingId
        ? supabase.from(TABLE).update(row).eq("id", editingId)
        : supabase.from(TABLE).insert([row]);
      const { data, error } = await query.select().single();
      if (error) throw error;

      // A replaced file is no longer needed (best effort)
      if (uploadedPath && editingRow?.file_path) {
        await supabase.storage.from(BUCKET).remove([editingRow.file_path]);
      }

      setInvoices((current) =>