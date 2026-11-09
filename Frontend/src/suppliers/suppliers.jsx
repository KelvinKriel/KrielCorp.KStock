import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient'; // Adjust path if needed
import './suppliers.css';

const SUPPLIER_TYPES = ['Supplier', 'Headquarters'];
const SUPPLIER_STATUSES = ['Active', 'Inactive'];

const slug = (s) => String(s || '').toLowerCase().replace(/\s+/g, '-');

// SUP-001, SUP-002 ... one higher than the biggest number already used
const nextId = (rows, field, prefix) => {
  const biggest = rows.reduce((max, r) => {
    const n = parseInt(String(r[field] ?? '').replace(/\D/g, ''), 10);
    return Number.isFinite(n) ? Math.max(max, n) : max;
  }, 0);
  return `${prefix}-${String(biggest + 1).padStart(3, '0')}`;
};

const blankSupplier = (rows = []) => ({
  supplier_name: '',
  supplier_id: nextId(rows, 'supplier_id', 'SUP'),
  supplier_email: '',
  supplier_type: 'Supplier',
  phone: '',
  contact_person: '',
  address: '',
  payment_terms: '',
  status: 'Active',
  notes: ''
});


function Suppliers() {
  const [suppliers, setSuppliers] = useState([]);
  const [orders, setOrders] = useState([]); // only used for the delete warning
  const [loading, setLoading] = useState(true);
  const [newSupplier, setNewSupplier] = useState(blankSupplier());
  const [editingSupplierId, setEditingSupplierId] = useState(null);
  const [savingSupplier, setSavingSupplier] = useState(false);
  const [supplierSearch, setSupplierSearch] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const [supRes, ordRes] = await Promise.all([
        supabase.from('suppliers').select('*').order('created_at', { ascending: true }),
        supabase.from('orders').select('order_id, supplier_id')
      ]);
      if (cancelled) return;
      if (supRes.error) console.error('Error loading suppliers:', supRes.error.message);
      if (ordRes.error) console.error('Error loading orders:', ordRes.error.message);
      const rows = supRes.data || [];
      setSuppliers(rows);
      setOrders(ordRes.data || []);
      setNewSupplier(blankSupplier(rows));
      setLoading(false);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // =============================================================== suppliers
  const handleSupplierInput = (e) => {
    const { name, value } = e.target;
    setNewSupplier((current) => ({ ...current, [name]: value }));
  };

  const handleSupplierSubmit = async (e) => {
    e.preventDefault();
    setNotice('');

    const clean = (v) => String(v ?? '').trim() || null;
    const payload = {
      supplier_name: newSupplier.supplier_name.trim(),
      supplier_id: newSupplier.supplier_id.trim(),
      supplier_email: clean(newSupplier.supplier_email),
      supplier_type: newSupplier.supplier_type,
      phone: clean(newSupplier.phone),
      contact_person: clean(newSupplier.contact_person),
      address: clean(newSupplier.address),
      payment_terms: clean(newSupplier.payment_terms),
      status: newSupplier.status,
      notes: clean(newSupplier.notes)
    };
    if (!payload.supplier_name || !payload.supplier_id) {
      alert('Please fill in the supplier name and supplier ID.');
      return;
    }

    setSavingSupplier(true);
    try {
      const query = editingSupplierId
        ? supabase.from('suppliers').update(payload).eq('id', editingSupplierId)
        : supabase.from('suppliers').insert([payload]);
      const { data, error } = await query.select().single();
      if (error) throw error;

      const updated = editingSupplierId
        ? suppliers.map((s) => (s.id === editingSupplierId ? data : s))
        : [...suppliers, data];
      setSuppliers(updated);
      setEditingSupplierId(null);
      setNewSupplier(blankSupplier(updated));
      setNotice(editingSupplierId ? 'Supplier updated.' : 'Supplier saved.');
    } catch (error) {
      console.error('Error saving supplier:', error);
      if (error.code === '23505') {
        alert('That Supplier ID is already used. Please pick another one.');
      } else {
        alert('Failed to save supplier: ' + error.message);
      }
    } finally {
      setSavingSupplier(false);
    }
  };

  const handleSupplierEdit = (row) => {
    setEditingSupplierId(row.id);
    setNotice('');
    setNewSupplier({
      supplier_name: row.supplier_name || '',
      supplier_id: row.supplier_id || '',
      supplier_email: row.supplier_email || '',
      supplier_type: row.supplier_type || 'Supplier',
      phone: row.phone || '',
      contact_person: row.contact_person || '',
      address: row.address || '',
      payment_terms: row.payment_terms || '',
      status: row.status || 'Active',
      notes: row.notes || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSupplierCancel = () => {
    setEditingSupplierId(null);
    setNewSupplier(blankSupplier(suppliers));
  };

  const handleSupplierDelete = async (row) => {
    const used = orders.filter((o) => o.supplier_id === row.supplier_id).length;
    const warning = used > 0 ? `\n\n${used} existing order(s) keep this supplier's name.` : '';
    if (!window.confirm(`Delete supplier "${row.supplier_name}"?${warning}`)) return;

    const { error } = await supabase.from('suppliers').delete().eq('id', row.id);
    if (error) {
      alert('Failed to delete supplier: ' + error.message);
      return;
    }
    const remaining = suppliers.filter((s) => s.id !== row.id);
    setSuppliers(remaining);
    if (editingSupplierId === row.id) {
      setEditingSupplierId(null);
      setNewSupplier(blankSupplier(remaining));
    }
  };

  const normalizedSupplierSearch = supplierSearch.trim().toLowerCase();
  const filteredSuppliers = suppliers.filter((s) =>
    [s.supplier_name, s.supplier_id, s.supplier_email, s.supplier_type, s.phone, s.contact_person, s.address, s.payment_terms, s.status]
      .some((v) => String(v ?? '').toLowerCase().includes(normalizedSupplierSearch))
  );

  return (
    <div className="frame ord-window">
      <h2>Suppliers</h2>
      <p className="subtitle">Save your suppliers and head office. Orders and supplier invoices pick from this list.</p>

      {notice && <p className="ord-notice">{notice}</p>}

      <section className="ord-section">
        <form className="ord-form" onSubmit={handleSupplierSubmit}>
          <h4>{editingSupplierId ? '✏️ Edit Supplier' : '➕ Add New Supplier'}</h4>
          <div className="ord-grid">
            <input type="text" name="supplier_name" placeholder="Supplier Name" value={newSupplier.supplier_name} onChange={handleSupplierInput} required />
            <input type="text" name="supplier_id" placeholder="Supplier ID" value={newSupplier.supplier_id} onChange={handleSupplierInput} required />
            <input type="email" name="supplier_email" placeholder="Supplier Email" value={newSupplier.supplier_email} onChange={handleSupplierInput} />
            <select name="supplier_type" value={newSupplier.supplier_type} onChange={handleSupplierInput}>
              {SUPPLIER_TYPES.map((t) => (
                <option key={t} value={t}>Type: {t}</option>
              ))}
            </select>
            <input type="text" name="contact_person" placeholder="Contact Person" value={newSupplier.contact_person} onChange={handleSupplierInput} />
            <input type="text" name="phone" placeholder="Phone Number" value={newSupplier.phone} onChange={handleSupplierInput} />
            <input type="text" name="address" placeholder="Address" value={newSupplier.address} onChange={handleSupplierInput} />
            <input type="text" name="payment_terms" placeholder="Payment Terms (e.g. 30 days)" value={newSupplier.payment_terms} onChange={handleSupplierInput} />
            <select name="status" value={newSupplier.status} onChange={handleSupplierInput}>
              {SUPPLIER_STATUSES.map((s) => (
                <option key={s} value={s}>Status: {s}</option>
              ))}
            </select>
            <input type="text" name="notes" placeholder="Notes (optional)" value={newSupplier.notes} onChange={handleSupplierInput} />
          </div>
          <div className="ord-actions">
            <button type="submit" className="primary-btn add-row-btn" disabled={savingSupplier}>
              {savingSupplier ? 'Saving...' : editingSupplierId ? 'Save Changes' : '+ Save Supplier'}
            </button>
            {editingSupplierId && (
              <button type="button" className="cancel-btn" onClick={handleSupplierCancel} disabled={savingSupplier}>
                Cancel
              </button>
            )}
          </div>
        </form>

        <input
          className="ord-search"
          type="search"
          aria-label="Search suppliers"
          placeholder="Search suppliers by name, ID, email, contact..."
          value={supplierSearch}
          onChange={(e) => setSupplierSearch(e.target.value)}
        />

        <div className="ord-table-wrap">
          <table className="ord-table suppliers-table">
            <thead>
              <tr>
                <th>Supplier</th>
                <th>ID</th>
                <th>Type</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Contact</th>
                <th>Terms</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="9" className="ord-empty">Loading...</td></tr>
              ) : filteredSuppliers.length === 0 ? (
                <tr>
                  <td colSpan="9" className="ord-empty">
                    {suppliers.length === 0 ? 'No suppliers saved yet. Use the form above to add one.' : 'No suppliers match your search.'}
                  </td>
                </tr>
              ) : (
                filteredSuppliers.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.supplier_name}</strong></td>
                    <td>{s.supplier_id}</td>
                    <td><span className={`ord-badge ${slug(s.supplier_type)}`}>{s.supplier_type}</span></td>
                    <td>{s.supplier_email || '—'}</td>
                    <td>{s.phone || '—'}</td>
                    <td>{s.contact_person || '—'}</td>
                    <td>{s.payment_terms || '—'}</td>
                    <td><span className={`ord-badge ${slug(s.status)}`}>{s.status}</span></td>
                    <td>
                      <button type="button" className="ord-btn" onClick={() => handleSupplierEdit(s)}>Edit</button>
                      <button type="button" className="ord-btn delete" onClick={() => handleSupplierDelete(s)}>Delete</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default Suppliers;