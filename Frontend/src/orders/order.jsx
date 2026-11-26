import React, { useState } from 'react';
import { useOrders } from './useOrders.js';
import { useAppSettings, formatMoney } from '../settings/settingsContext.jsx';
import './order.css';

const today = () => new Date().toISOString().slice(0, 10);
const blankOrder = (orders = []) => ({
  order_id: `PO-${String(orders.length + 1).padStart(3, '0')}`,
  supplier_id: '',
  ordered_by: '',
  order_date: today(),
  due_date: '',
  items: [],
  status: 'Draft',
  notes: ''
});

function Orders() {
  const { suppliers, orders, loading, error, saveOrder, deleteOrder } = useOrders();
  const { settings } = useAppSettings();
  const [form, setForm] = useState(blankOrder());
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const change = (e) => setForm((current) => ({ ...current, [e.target.name]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    if (!form.order_id.trim() || !form.supplier_id) return;
    setSaving(true);
    const saved = await saveOrder(form, editingId);
    setSaving(false);
    if (saved) {
      setEditingId(null);
      setForm(blankOrder(orders));
    }
  };

  const edit = (row) => {
    setEditingId(row.id);
    setForm({ ...blankOrder(orders), ...row });
  };

  const remove = async (row) => {
    if (window.confirm(`Delete order "${row.order_id}"?`)) await deleteOrder(row.id);
  };

  const visible = orders.filter((row) =>
    [row.order_id, row.supplier_id, row.status, row.ordered_by]
      .some((value) => String(value || '').toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="frame">
      <h2>Orders</h2>
      <p className="subtitle">Create and manage supplier purchase orders</p>
      {error && <p className="error-text">{error}</p>}
      <form className="client-insert-form" onSubmit={submit}>
        <div className="form-grid">
          <input name="order_id" value={form.order_id} onChange={change} placeholder="Order ID" required />
          <select name="supplier_id" value={form.supplier_id} onChange={change} required>
            <option value="">Select supplier</option>
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.supplier_id}>
                {supplier.supplier_name || supplier.supplier_id}
              </option>
            ))}
          </select>
          <input name="ordered_by" value={form.ordered_by} onChange={change} placeholder="Ordered by" />
          <input name="order_date" type="date" value={form.order_date} onChange={change} />
          <input name="due_date" type="date" value={form.due_date} onChange={change} />
          <select name="status" value={form.status} onChange={change}>
            {['Draft', 'Sent', 'Confirmed', 'Partially received', 'Received', 'Cancelled'].map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
          <textarea name="notes" value={form.notes} onChange={change} placeholder="Notes" />
        </div>
        <button className="primary-btn" type="submit" disabled={saving}>
          {saving ? 'Saving...' : editingId ? 'Update Order' : 'Add Order'}
        </button>
      </form>
      <input className="table-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search orders" />
      <div className="table-container">
        <table className="data-table">
          <thead><tr><th>Order</th><th>Supplier</th><th>Status</th><th>Total</th><th>Actions</th></tr></thead>
          <tbody>
            {loading ? <tr><td className="empty-table" colSpan="5">Loading...</td></tr> :
              visible.map((row) => (
                <tr key={row.id}>
                  <td>{row.order_id}</td><td>{row.supplier_id}</td><td>{row.status}</td>
                  <td>{formatMoney(settings.currency, row.total)}</td>
                  <td>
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

export default Orders;
