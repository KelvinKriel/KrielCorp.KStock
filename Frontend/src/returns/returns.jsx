import React, { useState } from 'react';
import { useReturns } from './useReturns.js';
import { useAppSettings, formatMoney } from '../settings/settingsContext';
import './returns.css';

const blankReturn = () => ({
  return_id: '', invoice_id: '', client_id: '', client_name: '', product_id: '',
  product_name: '', qty: '1', reason: '', condition: 'Resellable', restock: true,
  refund_amount: '', return_date: new Date().toISOString().slice(0, 10), status: 'Pending'
});

function Returns() {
  const { returns, loading, error, saveReturn, deleteReturn } = useReturns();
  const { settings } = useAppSettings();
  const [form, setForm] = useState(blankReturn());
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const change = (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((current) => ({ ...current, [e.target.name]: value }));
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!form.return_id.trim()) return;
    setSaving(true);
    const saved = await saveReturn(form, editingId);
    setSaving(false);
    if (saved) { setEditingId(null); setForm(blankReturn()); }
  };
  const edit = (row) => { setEditingId(row.id); setForm({ ...blankReturn(), ...row }); };
  const remove = async (row) => {
    if (window.confirm(`Delete return "${row.return_id}"?`)) await deleteReturn(row.id);
  };
  const visible = returns.filter((row) =>
    [row.return_id, row.client_name, row.product_name, row.status]
      .some((value) => String(value || '').toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="frame">
      <h2>Returns</h2>
      {error && <p className="error-text">{error}</p>}
      <form className="return-insert-form" onSubmit={submit}>
        <div className="form-grid">
          <input name="return_id" value={form.return_id} onChange={change} placeholder="Return ID" required />
          <input name="invoice_id" value={form.invoice_id} onChange={change} placeholder="Invoice ID" />
          <input name="client_name" value={form.client_name} onChange={change} placeholder="Client Name" />
          <input name="product_name" value={form.product_name} onChange={change} placeholder="Product" />
          <input name="qty" type="number" min="1" value={form.qty} onChange={change} placeholder="Quantity" />
          <input name="reason" value={form.reason} onChange={change} placeholder="Reason" />
          <input name="refund_amount" value={form.refund_amount} onChange={change} placeholder="Refund Amount" />
          <input name="return_date" type="date" value={form.return_date} onChange={change} />
          <select name="condition" value={form.condition} onChange={change}>
            <option>Resellable</option><option>Damaged</option>
          </select>
          <select name="status" value={form.status} onChange={change}>
            {['Pending', 'Approved', 'Received', 'Refunded', 'Rejected'].map((status) => <option key={status}>{status}</option>)}
          </select>
          <label><input name="restock" type="checkbox" checked={form.restock} onChange={change} /> Restock item</label>
        </div>
        <button className="primary-btn" type="submit" disabled={saving}>{saving ? 'Saving...' : editingId ? 'Update Return' : 'Add Return'}</button>
      </form>
      <input className="table-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search returns" />
      <div className="table-container">
        <table className="data-table">
          <thead><tr><th>Return</th><th>Client</th><th>Product</th><th>Qty</th><th>Refund</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {loading ? <tr><td className="empty-table" colSpan="7">Loading...</td></tr> :
              visible.map((row) => (
                <tr key={row.id}>
                  <td>{row.return_id}</td><td>{row.client_name}</td><td>{row.product_name}</td><td>{row.qty}</td>
                  <td>{formatMoney(settings.currency, row.refund_amount)}</td><td>{row.status}</td>
                  <td><button className="action-btn" type="button" onClick={() => edit(row)}>Edit</button><button className="action-btn delete" type="button" onClick={() => remove(row)}>Delete</button></td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Returns;
