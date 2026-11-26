import { useEffect, useState } from 'react';
import { supabase } from '../../supabaseClient';
import { useAuth } from '../Auth/useAuth.js';

export function useSupplierInvoices() {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    let active = true;
    const load = async () => {
      const [invoiceRes, supplierRes, orderRes] = await Promise.all([
        supabase.from('supplier_invoices').select('*').order('created_at', { ascending: true }),
        supabase.from('suppliers').select('*').order('created_at', { ascending: true }),
        supabase.from('orders').select('*').order('created_at', { ascending: true })
      ]);
      if (!active) return;
      const failed = invoiceRes.error || supplierRes.error || orderRes.error;
      if (failed) setError(failed.message);
      setInvoices(invoiceRes.data || []);
      setSuppliers(supplierRes.data || []);
      setOrders(orderRes.data || []);
      setLoading(false);
    };
    load();
    return () => { active = false; };
  }, [user?.id]);

  const saveInvoice = async (payload, file, editingId) => {
    setError('');
    let file_path = null;
    let file_name = null;
    if (file) {
      const path = `${user.id}/${Date.now()}-${file.name}`;
      const uploaded = await supabase.storage.from('supplier-invoices').upload(path, file);
      if (uploaded.error) { setError(uploaded.error.message); return null; }
      file_path = path;
      file_name = file.name;
    }
    const row = { ...payload, file_path, file_name };
    const query = editingId
      ? supabase.from('supplier_invoices').update(row).eq('id', editingId)
      : supabase.from('supplier_invoices').insert([row]);
    const result = await query.select().single();
    if (result.error) { setError(result.error.message); return null; }
    setInvoices((current) => editingId
      ? current.map((item) => item.id === editingId ? result.data : item)
      : [...current, result.data]);
    return result.data;
  };

  const markPaid = async (id) => {
    const result = await supabase.from('supplier_invoices').update({ status: 'Paid', paid_date: new Date().toISOString().slice(0, 10) }).eq('id', id).select().single();
    if (result.error) { setError(result.error.message); return false; }
    setInvoices((current) => current.map((item) => item.id === id ? result.data : item));
    return true;
  };

  const deleteInvoice = async (id) => {
    const result = await supabase.from('supplier_invoices').delete().eq('id', id);
    if (result.error) { setError(result.error.message); return false; }
    setInvoices((current) => current.filter((item) => item.id !== id));
    return true;
  };

  const getFileUrl = async (path) => {
    if (!path) return null;
    const result = await supabase.storage.from('supplier-invoices').createSignedUrl(path, 3600);
    return result.data?.signedUrl || null;
  };

  return { invoices, suppliers, orders, loading, error, saveInvoice, markPaid, deleteInvoice, getFileUrl };
}
