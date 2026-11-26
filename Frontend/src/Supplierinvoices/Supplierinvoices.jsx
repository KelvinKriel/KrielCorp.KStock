import React, { useState } from 'react';
import { useSupplierInvoices } from './useSupplierInvoices.js';
import { useAppSettings, formatMoney } from '../settings/settingsContext';
import './suppliers.css';

function SupplierInvoices() {
  const { invoices, suppliers, loading, error, saveInvoice, markPaid, deleteInvoice } = useSupplierInvoices();
  const { settings } = useAppSettings();
  const [form, setForm] = useState({ invoice_no: '', supplier_id: '', order_id: '', invoice_date: new Date().toISOString().slice(0, 10), due_date: '', total: '', status: 'Unpaid', notes: '' });
  const [file, setFile] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const change = (e) => setForm((current) => ({ ...current, [e.target.name]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const saved = await saveInvoice(form, file, editingId);
    setSaving(false);
    if (saved) {
      setEditingId(null);
      setFile(null);
      setForm({ invoice_no: '', supplier_id: '', order_id: '', invoice_date: new Date().toISOString().slice(0, 10), due_date: '', total: '', status: 'Unpaid', notes: '' });
    }
  };
  const edit = (row) => { setEditingId(row.id); setForm({ ...row }); };
  const remove = async (row) => {
    if (window.confirm(`Delete supplier invoice "${row.invoice_no}"?`)) await deleteInvoice(row.id);
  };

  return (
    <div className="sinv-window">
      <h2>Supplier Invoices</h2>
      {error && <p className="error-text">{error}</p>}
      <form className="sinv-form" onSubmit={submit}>
        <div className="form-grid">
          <input name="invoice_no" value={form.invoice_no} onChange={change} placeholder="Invoice Number" required />
          <select name="supplier_id" value={form.supplier_id} onChange={change} required>
            <option value="">Select supplier</option>
            {suppliers.map((supplier) => <option key={supplier.id} value={supplier.supplier_id}>{supplier.supplier_name}</option>)}
          </select>
          <input name="invoice_date" type="date" value={form.invoice_date} onChange={change} />
          <input name="due_date" type="date" value={form.due_date} onChange={change} />
          <input name="total" value={form.total} onChange={change} placeholder="Total" />
          <select name="status" value={form.status} onChange={change}><option>Unpaid</option><option>Paid</option></select>
          <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        </div>
        <button className="primary-btn" type="submit" disabled={saving}>{saving ? 'Saving...' : editingId ? 'Update Invoice' : 'Add Invoice'}</button>
      </form>
      <div className="table-container">
        <table className="data-table">
          <thead><tr><th>Invoice</th><th>Supplier</th><th>Due</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {loading ? <tr><td className="empty-table" colSpan="6">Loading...</td></tr> :
              invoices.map((row) => (
                <tr key={row.id}>
                  <td>{row.invoice_no}</td><td>{row.supplier_id}</td><td>{row.due_date}</td>
                  <td>{formatMoney(settings.currency, row.total)}</td><td>{row.status}</td>
                  <td>
                    {row.status !== 'Paid' && <button className="action-btn" type="button" onClick={() => markPaid(row.id)}>Paid</button>}
                    <button className="action-btn" type="button" onClick={() => edit(row)}>Edit</button>
                    <button className="action-btn delete" type="button" onClick={() => remove(row)}>Delete</button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default SupplierInvoices;
