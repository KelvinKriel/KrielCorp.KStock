import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient'; // Adjust path if needed
import { formatMoney, useAppSettings } from '../settings/settingsContext';
import './suppliers.css';

const BUCKET = 'supplier-invoices'; // private Storage bucket created by schema.sql
const STATUSES = ['Unpaid', 'Paid'];
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['pdf', 'png', 'jpg', 'jpeg'];

const pad = (n) => String(n).padStart(2, '0');
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const extensionOf = (name) => String(name || '').split('.').pop().toLowerCase();
const safeName = (name) => String(name).replace(/[^\w.\-]+/g, '_');

const blankInvoice = () => ({
  invoice_no: '',
  supplier_id: '',
  order_id: '',
  invoice_date: todayISO(),
  due_date: '',
  total: '',
  status: 'Unpaid',
  paid_date: '',
  notes: ''
});

const isOverdue = (inv) => String(inv.status).toLowerCase() === 'unpaid' && inv.due_date && inv.due_date < todayISO();

// Bills received from suppliers (what YOU owe). Client invoices live in Invoices.jsx.
function SupplierInvoices() {
  const { settings } = useAppSettings();
  const money = (amount) => formatMoney(settings.currency, amount);
  const [invoices, setInvoices] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [newInvoice, setNewInvoice] = useState(blankInvoice());
  const [file, setFile] = useState(null);
  const [fileKey, setFileKey] = useState(0); // changing this clears the file picker
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const [invRes, supRes, ordRes] = await Promise.all([
        supabase.from('supplier_invoices').select('*').order('created_at', { ascending: true }),
        supabase.from('suppliers').select('supplier_id, supplier_name, status'),
        supabase.from('orders').select('order_id, supplier_id, total')
      ]);
      if (cancelled) return;
      if (invRes.error) console.error('Error loading supplier invoices:', invRes.error.message);
      if (supRes.error) console.error('Error loading suppliers:', supRes.error.message);
      if (ordRes.error) console.error('Error loading orders:', ordRes.error.message);
      setInvoices(invRes.data || []);
      setSuppliers(supRes.data || []);
      setOrders(ordRes.data || []);
      setLoading(false);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const editingRow = invoices.find((i) => i.id === editingId) || null;
  const selectedSupplier = suppliers.find((s) => s.supplier_id === newInvoice.supplier_id) || null;
  const ordersOfSupplier = orders.filter((o) => o.supplier_id === newInvoice.supplier_id);
  const supplierOptions = suppliers.filter((s) => s.status !== 'Inactive' || s.supplier_id === newInvoice.supplier_id);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNotice('');

    if (name === 'supplier_id') {
      setNewInvoice((current) => ({ ...current, supplier_id: value, order_id: '' }));
      return;
    }
    if (name === 'order_id') {
      const order = orders.find((o) => o.order_id === value && o.supplier_id === newInvoice.supplier_id);
      setNewInvoice((current) => ({
        ...current,
        order_id: value,
        // fill in the total from the order, but never overwrite one the user already typed
        total: current.total === '' && order?.total ? String(order.total) : current.total
      }));
      return;
    }
    setNewInvoice((current) => ({ ...current, [name]: value }));
  };

  const handleFileChange = (e) => {
    const chosen = e.target.files?.[0] || null;
    setNotice('');
    if (!chosen) {
      setFile(null);
      return;
    }
    if (!ALLOWED_EXTENSIONS.includes(extensionOf(chosen.name))) {
      alert('Please choose a PDF, PNG or JPG file.');
      setFile(null);
      setFileKey((k) => k + 1);
      return;
    }
    if (chosen.size > MAX_BYTES) {
      alert('That file is larger than 10 MB. Please choose a smaller one.');
      setFile(null);
      setFileKey((k) => k + 1);
      return;
    }
    setFile(chosen);
  };

  const resetForm = () => {
    setEditingId(null);
    setFile(null);
    setFileKey((k) => k + 1);
    setNewInvoice(blankInvoice());
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNotice('');

    const supplierName = selectedSupplier?.supplier_name ?? editingRow?.supplier_name ?? '';
    const total = Number(newInvoice.total);
    if (!newInvoice.invoice_no.trim()) {
      alert("Please enter the supplier's invoice number.");
      return;
    }
    if (!newInvoice.supplier_id || !supplierName) {
      alert('Please choose the supplier. Add suppliers in the Suppliers tab first if they are not listed.');
      return;
    }
    if (newInvoice.total === '' || !(total >= 0)) {
      alert('Please enter the invoice total.');
      return;
    }

    setSaving(true);
    let uploadedPath = null;
    try {
      let file_path = editingRow?.file_path ?? null;
      let file_name = editingRow?.file_name ?? null;

      if (file) {
        const { data: userData, error: userError } = await supabase.auth.getUser();
        if (userError || !userData?.user) throw new Error('You are not signed in.');
        // Files go in a folder named after the user, which is what the Storage policies check
        const path = `${userData.user.id}/${Date.now()}-${safeName(file.name)}`;
        const { error: uploadError } = await supabase.storage
          .from(BUCKET)
          .upload(path, file, { contentType: file.type || undefined, upsert: false });
        if (uploadError) throw uploadError;
        uploadedPath = path;
        file_path = path;
        file_name = file.name;
      }

      const paid = newInvoice.status === 'Paid';
      const payload = {
        invoice_no: newInvoice.invoice_no.trim(),
        supplier_id: newInvoice.supplier_id,
        supplier_name: supplierName,
        order_id: newInvoice.order_id || null,
        invoice_date: newInvoice.invoice_date || null,
        due_date: newInvoice.due_date || null,
        total: Math.round(total * 100) / 100,
        status: newInvoice.status,
        paid_date: paid ? newInvoice.paid_date || todayISO() : null,
        file_path,
        file_name,
        notes: newInvoice.notes.trim() || null
      };

      const query = editingId
        ? supabase.from('supplier_invoices').update(payload).eq('id', editingId)
        : supabase.from('supplier_invoices').insert([payload]);
      const { data, error } = await query.select().single();
      if (error) throw error;

      // A replaced file is no longer needed (best effort)
      if (uploadedPath && editingRow?.file_path) {
        await supabase.storage.from(BUCKET).remove([editingRow.file_path]);
      }

      setInvoices(editingId ? invoices.map((i) => (i.id === editingId ? data : i)) : [...invoices, data]);
      setNotice(editingId ? 'Supplier invoice updated.' : 'Supplier invoice saved.');
      resetForm();
    } catch (error) {
      console.error('Error saving supplier invoice:', error);
      // Don't leave an orphaned file behind if the row could not be saved
      if (uploadedPath) await supabase.storage.from(BUCKET).remove([uploadedPath]);
      if (error.code === '23505') {
        alert('That invoice number is already saved for this supplier.');
      } else {
        alert('Failed to save supplier invoice: ' + error.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleEditClick = (row) => {
    setEditingId(row.id);
    setFile(null);
    setFileKey((k) => k + 1);
    setNotice('');
    setNewInvoice({
      invoice_no: row.invoice_no || '',
      supplier_id: row.supplier_id || '',
      order_id: row.order_id || '',
      invoice_date: row.invoice_date || '',
      due_date: row.due_date || '',
      total: row.total == null ? '' : String(row.total),
      status: row.status || 'Unpaid',
      paid_date: row.paid_date || '',
      notes: row.notes || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMarkPaid = async (row) => {
    const { data, error } = await supabase
      .from('supplier_invoices')
      .update({ status: 'Paid', paid_date: todayISO() })
      .eq('id', row.id)
      .select()
      .single();
    if (error) {
      alert('Failed to mark as paid: ' + error.message);
      return;
    }
    setInvoices(invoices.map((i) => (i.id === row.id ? data : i)));
  };

  const handleDeleteClick = async (row) => {
    const fileNote = row.file_path ? '\n\nThe uploaded file will be deleted too.' : '';
    if (!window.confirm(`Delete supplier invoice "${row.invoice_no}"?${fileNote}`)) return;

    const { error } = await supabase.from('supplier_invoices').delete().eq('id', row.id);
    if (error) {
      alert('Failed to delete supplier invoice: ' + error.message);
      return;
    }
    if (row.file_path) await supabase.storage.from(BUCKET).remove([row.file_path]);

    setInvoices(invoices.filter((i) => i.id !== row.id));
    if (editingId === row.id) resetForm();
  };

  // The bucket is private, so open the file through a short-lived signed link
  const handleViewFile = async (row) => {
    const tab = window.open('', '_blank');
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(row.file_path, 120);
    if (error || !data?.signedUrl) {
      if (tab) tab.close();
      alert('Could not open the file: ' + (error?.message || 'no link returned'));
      return;
    }
    if (tab) {
      tab.location.href = data.signedUrl;
    } else {
      window.open(data.signedUrl, '_blank');
    }
  };

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredInvoices = invoices.filter((i) =>
    [i.invoice_no, i.supplier_id, i.supplier_name, i.order_id, i.invoice_date, i.due_date, i.status, i.file_name, i.notes]
      .some((v) => String(v ?? '').toLowerCase().includes(normalizedSearch))
  );

  const unpaid = invoices.filter((i) => String(i.status).toLowerCase() === 'unpaid');
  const unpaidTotal = unpaid.reduce((sum, i) => sum + (Number(i.total) || 0), 0);
  const overdueCount = invoices.filter(isOverdue).length;

  return (
    <div className="frame sinv-window">
      <h2>Supplier Invoices</h2>
      <p className="subtitle">Bills you receive from suppliers. Upload the file you downloaded from your email and track what you owe.</p>

      <div className="sinv-summary">
        <span><strong>{invoices.length}</strong> invoices</span>
        <span>You owe: <strong>{money(unpaidTotal)}</strong> on <strong>{unpaid.length}</strong> unpaid</span>
        <span className={overdueCount > 0 ? 'sinv-overdue-text' : ''}><strong>{overdueCount}</strong> overdue</span>
      </div>

      {notice && <p className="sinv-notice">{notice}</p>}

      <form className="sinv-form" onSubmit={handleSubmit}>
        <h3>{editingId ? '✏️ Edit Supplier Invoice' : '📥 Add Supplier Invoice'}</h3>
        <div className="sinv-grid">
          <input type="text" name="invoice_no" placeholder="Supplier's invoice number" value={newInvoice.invoice_no} onChange={handleInputChange} required />

          <select name="supplier_id" value={newInvoice.supplier_id} onChange={handleInputChange} required>
            <option value="" disabled>Supplier...</option>
            {supplierOptions.map((s) => (
              <option key={s.supplier_id} value={s.supplier_id}>{s.supplier_name} ({s.supplier_id})</option>
            ))}
            {newInvoice.supplier_id && !selectedSupplier && (
              <option value={newInvoice.supplier_id}>{editingRow?.supplier_name || newInvoice.supplier_id} (removed)</option>
            )}
          </select>

          <select name="order_id" value={newInvoice.order_id} onChange={handleInputChange} disabled={!newInvoice.supplier_id}>
            <option value="">Linked order (optional)</option>
            {ordersOfSupplier.map((o) => (
              <option key={o.order_id} value={o.order_id}>{o.order_id} — {money(o.total)}</option>
            ))}
          </select>

          <label className="sinv-field">
            <span>Invoice date</span>
            <input type="date" name="invoice_date" value={newInvoice.invoice_date} onChange={handleInputChange} />
          </label>
          <label className="sinv-field">
            <span>Due date</span>
            <input type="date" name="due_date" value={newInvoice.due_date} onChange={handleInputChange} />
          </label>

          <input type="number" min="0" step="0.01" name="total" placeholder={`Invoice total (${settings.currency || 'R'})`} value={newInvoice.total} onChange={handleInputChange} required />

          <select name="status" value={newInvoice.status} onChange={handleInputChange}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>Status: {s}</option>
            ))}
          </select>

          {newInvoice.status === 'Paid' && (
            <label className="sinv-field">
              <span>Paid on</span>
              <input type="date" name="paid_date" value={newInvoice.paid_date} onChange={handleInputChange} />
            </label>
          )}

          <input type="text" name="notes" placeholder="Notes (optional)" value={newInvoice.notes} onChange={handleInputChange} />
        </div>

        <div className="sinv-file-row">
          <label className="sinv-file-label">
            <span>{editingRow?.file_name ? 'Replace the file (optional)' : 'Invoice file (PDF, PNG or JPG, max 10 MB)'}</span>
            <input key={fileKey} type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" onChange={handleFileChange} />
          </label>
          {editingRow?.file_name && !file && <p className="sinv-hint">Current file: {editingRow.file_name}</p>}
          {file && <p className="sinv-hint">Selected: {file.name}</p>}
        </div>

        {!loading && suppliers.length === 0 && (
          <p className="sinv-hint">No suppliers saved yet. Add one in the Suppliers tab first.</p>
        )}

        <div className="sinv-actions">
          <button type="submit" className="primary-btn add-row-btn" disabled={saving}>
            {saving ? 'Saving...' : editingId ? 'Save Changes' : '+ Save Supplier Invoice'}
          </button>
          {editingId && (
            <button type="button" className="cancel-btn" onClick={resetForm} disabled={saving}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <input
        className="sinv-search"
        type="search"
        aria-label="Search supplier invoices"
        placeholder="Search by invoice number, supplier, order, status..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />

      <div className="sinv-table-wrap">
        <table className="sinv-table">
          <thead>
            <tr>
              <th>Invoice</th>
              <th>Supplier</th>
              <th>Order</th>
              <th>Invoice date</th>
              <th>Due date</th>
              <th>Total</th>
              <th>Status</th>
              <th>File</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="9" className="sinv-empty">Loading...</td></tr>
            ) : filteredInvoices.length === 0 ? (
              <tr>
                <td colSpan="9" className="sinv-empty">
                  {invoices.length === 0 ? 'No supplier invoices yet.' : 'No supplier invoices match your search.'}
                </td>
              </tr>
            ) : (
              filteredInvoices.map((i) => (
                <tr key={i.id}>
                  <td><strong>{i.invoice_no}</strong></td>
                  <td>
                    {i.supplier_name}
                    <br />
                    <small className="sinv-sub">{i.supplier_id}</small>
                  </td>
                  <td>{i.order_id || '—'}</td>
                  <td>{i.invoice_date || '—'}</td>
                  <td>{i.due_date || '—'}</td>
                  <td>{money(i.total)}</td>
                  <td>
                    <span className={`sinv-badge ${String(i.status || 'unpaid').toLowerCase()}`}>{i.status}</span>
                    {isOverdue(i) && <span className="sinv-badge overdue sinv-inline">Overdue</span>}
                  </td>
                  <td>
                    {i.file_path ? (
                      <button type="button" className="sinv-btn" onClick={() => handleViewFile(i)} title={i.file_name}>📎 View</button>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    {String(i.status).toLowerCase() === 'unpaid' && (
                      <button type="button" className="sinv-btn" onClick={() => handleMarkPaid(i)}>Mark paid</button>
                    )}
                    <button type="button" className="sinv-btn" onClick={() => handleEditClick(i)}>Edit</button>
                    <button type="button" className="sinv-btn delete" onClick={() => handleDeleteClick(i)}>Delete</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default SupplierInvoices;