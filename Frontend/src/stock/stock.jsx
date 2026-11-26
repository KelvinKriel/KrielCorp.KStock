import React, { useState } from 'react';
import { useStock } from './useStock.js';
import { useAppSettings } from '../settings/settingsContext';
import './stock.css';

const blankStock = () => ({
  name: '', id: '', supplier: '', location: '', buyPrice: '', sellPrice: '',
  profitPerc: '', receiveDate: '', inStock: '', qty: ''
});

function Stock() {
  const { stock, loading, error, addStock, updateStock, deleteStock } = useStock();
  const { settings } = useAppSettings();
  const [form, setForm] = useState(blankStock());
  const [editingIndex, setEditingIndex] = useState(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const change = (e) => setForm((current) => ({ ...current, [e.target.name]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    const ok = editingIndex !== null
      ? await updateStock(stock[editingIndex].dbId, form)
      : await addStock(form);
    setSaving(false);
    if (ok) { setEditingIndex(null); setForm(blankStock()); }
  };
  const edit = (index) => { setEditingIndex(index); setForm({ ...stock[index] }); };
  const remove = async (index) => {
    if (window.confirm(`Delete stock item "${stock[index].name}"?`)) await deleteStock(stock[index].dbId);
  };
  const visible = stock.filter((item) =>
    [item.name, item.id, item.supplier, item.location]
      .some((value) => String(value || '').toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="frame">
      <h2>Stock Count</h2>
      {error && <p className="error-text">{error}</p>}
      <form className="stock-insert-form" onSubmit={submit}>
        <div className="form-grid">
          <input name="name" value={form.name} onChange={change} placeholder="Product Name" required />
          <input name="id" value={form.id} onChange={change} placeholder="Product ID" />
          <input name="supplier" value={form.supplier} onChange={change} placeholder="Supplier" />
          <input name="location" value={form.location} onChange={change} placeholder="Location" />
          <input name="buyPrice" value={form.buyPrice} onChange={change} placeholder="Buy Price" />
          <input name="sellPrice" value={form.sellPrice} onChange={change} placeholder="Sell Price" />
          <input name="profitPerc" value={form.profitPerc} onChange={change} placeholder="Profit %" />
          <input name="receiveDate" type="date" value={form.receiveDate} onChange={change} />
          <input name="qty" type="number" value={form.qty} onChange={change} placeholder="Quantity" />
          <input name="inStock" value={form.inStock} onChange={change} placeholder="In Stock" />
        </div>
        <button className="primary-btn" type="submit" disabled={saving}>{saving ? 'Saving...' : editingIndex !== null ? 'Update Stock' : 'Add Stock'}</button>
      </form>
      <input className="table-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search stock" />
      <div className="table-container">
        <table className="data-table">
          <thead><tr><th>Name</th><th>ID</th><th>Supplier</th><th>Buy</th><th>Sell</th><th>Qty</th><th>Actions</th></tr></thead>
          <tbody>
            {loading ? <tr><td className="empty-table" colSpan="7">Loading...</td></tr> :
              visible.map((item) => {
                const index = stock.indexOf(item);
                return (
                  <tr key={item.dbId || index}>
                    <td>{item.name}</td><td>{item.id}</td><td>{item.supplier}</td><td>{item.buyPrice}</td><td>{item.sellPrice}</td><td>{item.qty}</td>
                    <td><button className="action-btn" type="button" onClick={() => edit(index)}>Edit</button><button className="action-btn delete" type="button" onClick={() => remove(index)}>Delete</button></td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Stock;
