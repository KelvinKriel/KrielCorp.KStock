import React, { useState } from 'react';
import { useSuppliers } from './useSuppliers.js';
import './suppliers.css';

const blankSupplier = () => ({
  supplier_name: '', supplier_id: '', supplier_email: '', supplier_type: 'Supplier',
  phone: '', contact_person: '', address: '', payment_terms: '', status: 'Active', notes: ''
});

function Suppliers() {
  const { suppliers, loading, error, saveSupplier, deleteSupplier, ordersUsing } = useSuppliers();
  const [form, setForm] = useState(blankSupplier());
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const change = (e) => setForm((current) => ({ ...current, [e.target.name]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    if (!form.supplier_name.trim() || !form.supplier_id.trim()) return;
    setSaving(true);
    const saved = await saveSupplier(form, editingId);
    setSaving(false);
    if (saved) { setEditingId(null); setForm(blankSupplier()); }
  };
  const edit = (row) => { setEditingId(row.id); setForm({ ...blankSupplier(), ...row }); };
  const remove = async (row) => {
    const count = ordersUsing(row.supplier_id);
    if (!window.confirm(count ? `This supplier is used by ${count} order(s). Delete anyway?` : `Delete supplier "${row.supplier_name}"?`)) return;
    await deleteSupplier(row.id);
  };
  const visible = suppliers.filter((row) =>
    [row.supplier_name, row.supplier_id, row.supplier_email, row.status]
      .some((value) => String(value || '').toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="frame">
      <h2>Suppliers</h2>
      {error && <p className="error-text">{error}</p>}
      <form className="supplier-insert-form" onSubmit={submit}>
        <div className="form-grid">
          <input name="supplier_name" value={form.supplier_name} onChange={change} placeholder="Supplier Name" required />
          <input name="supplier_id" value={form.supplier_id} onChange={change} placeholder="Supplier ID" required />
          <input name="supplier_email" type="email" value={form.supplier_email} onChange={change} placeholder="Email" />
          <input name="phone" value={form.phone} onChange={change} placeholder="Phone" />
          <input name="contact_person" value={form.contact_person} onChange={change} placeholder="Contact person" />
          <input name="address" value={form.address} onChange={change} placeholder="Address" />
          <input name="payment_terms" value={form.payment_terms} onChange={change} placeholder="Payment terms" />
          <select name="supplier_type" value={form.supplier_type} onChange={change}>
            <option>Supplier</option><option>Headquarters</option>
          </select>
          <select name="status" value={form.status} onChange={change}>
            <option>Active</option><option>Inactive</option>
          </select>
        </div>
        <button className="primary-btn" type="submit" disabled={saving}>{saving ? 'Saving...' : editingId ? 'Update Supplier' : 'Add Supplier'}</button>
      </form>
      <input className="table-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search suppliers" />
      <div className="table-container">
        <table className="data-table">
          <thead><tr><th>Name</th><th>ID</th><th>Email</th><th>Phone</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {loading ? <tr><td className="empty-table" colSpan="6">Loading...</td></tr> :
              visible.map((row) => (
                <tr key={row.id}>
                  <td>{row.supplier_name}</td><td>{row.supplier_id}</td><td>{row.supplier_email}</td>
                  <td>{row.phone}</td><td>{row.status}</td>
                  <td><button className="action-btn" type="button" onClick={() => edit(row)}>Edit</button><button className="action-btn delete" type="button" onClick={() => remove(row)}>Delete</button></td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Suppliers;
