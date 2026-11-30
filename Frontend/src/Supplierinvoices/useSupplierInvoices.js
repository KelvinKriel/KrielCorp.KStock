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

// qty x unit price of one item, rounded to cents
export const lineTotal = (item) =>
  Math.round((Number(item?.qty) || 0) * (Number(item?.unit_cost) || 0) * 100) / 100;

// the invoice total = the sum of every item's line total
export const itemsTotalOf = (items) =>
  Array.isArray(items) ? Math.round(items.reduce((sum, it) => sum + lineTotal(it), 0) * 100) / 100 : 0;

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
        supabase.from("suppliers").select("supplier_id, supplier_name, status, supplier_email, phone, address, payment_terms"),
        supabase.from("orders").select("order_id, supplier_id, total, items")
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

      // the total is always worked out here from the items, never trusted from the form
      const items = Array.isArray(payload.items) ? payload.items : [];
      const total = items.length > 0 ? itemsTotalOf(items) : Number(payload.total) || 0;
      const row = { ...payload, items, total, file_path, file_name };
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
        editingId ? current.map((i) => (i.id === editingId ? data : i)) : [...current, data]
      );
      return data;
    } catch (err) {
      // Don't leave an orphaned file behind if the row could not be saved
      if (uploadedPath) await supabase.storage.from(BUCKET).remove([uploadedPath]);
      setError(
        err.code === "23505"
          ? "That invoice number is already saved for this supplier."
          : "Failed to save supplier invoice: " + err.message
      );
      return null;
    }
  };

  const markPaid = async (row) => {
    setError("");
    const { data, error } = await supabase
      .from(TABLE)
      .update({ status: "Paid", paid_date: todayISO() })
      .eq("id", row.id)
      .select()
      .single();
    if (error) { setError("Failed to mark as paid: " + error.message); return false; }
    setInvoices((current) => current.map((i) => (i.id === row.id ? data : i)));
    return true;
  };

  const deleteInvoice = async (row) => {
    setError("");
    const { error } = await supabase.from(TABLE).delete().eq("id", row.id);
    if (error) { setError("Failed to delete supplier invoice: " + error.message); return false; }
    if (row.file_path) await supabase.storage.from(BUCKET).remove([row.file_path]);
    setInvoices((current) => current.filter((i) => i.id !== row.id));
    return true;
  };

  // The bucket is private, so files open through a short-lived (120 second) signed link
  const getFileUrl = async (row) => {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(row.file_path, 120);
    if (error || !data?.signedUrl) {
      setError("Could not open the file: " + (error?.message || "no link returned"));
      return null;
    }
    return data.signedUrl;
  };

  return { invoices, suppliers, orders, loading, error, saveInvoice, markPaid, deleteInvoice, getFileUrl };
}