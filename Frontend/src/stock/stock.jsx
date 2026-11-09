import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import { stockFromDb, stockToDb } from '../dbMappers';
import { formatMoney, useAppSettings } from '../settings/settingsContext';
import './stock.css';

const emptyStock = {
  name: '',
  id: '',
  supplier: '',
  location: '',
  buyPrice: '',
  sellPrice: '',
  profitPerc: '',
  receiveDate: '',
  inStock: '',
  qty: ''
};

const toNum = (s) => parseFloat(String(s ?? '').replace(/[^\d.]/g, '')) || 0;
const round2 = (n) => Math.round(n * 100) / 100;

function Stock() {
  const { settings } = useAppSettings();
  const currency = settings.currency || 'R';
  const defaultProfit = String(settings.profitmargin || '').trim();
  const [stock, setStock] = useState([]);
  const [newStock, setNewStock] = useState(() => ({ ...emptyStock, profitPerc: defaultProfit }));
  const [editingIndex, setEditingIndex] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setNewStock((current) => current.profitPerc || editingIndex !== null
      ? current
      : { ...current, profitPerc: defaultProfit });
  }, [defaultProfit, editingIndex]);

  useEffect(() => {
    const loadStock = async () => {
      const { data, error } = await supabase
        .from('stock')
        .select('*')
        .order('created_at', { ascending: true });
      if (error) {
        console.error('Error fetching stock from database:', error.message);
        return;
      }
      setStock((data || []).map(stockFromDb));
    };
    loadStock();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewStock((currentStock) => {
      const updatedStock = { ...currentStock, [name]: value };
      if (name === 'buyPrice' || name === 'profitPerc') {
        const buy = toNum(updatedStock.buyPrice);
        const profitValue = String(updatedStock.profitPerc || defaultProfit).trim();
        if (buy && profitValue) {
          const profit = toNum(profitValue);
          updatedStock.sellPrice = `${currency}${round2(buy + (buy * profit) / 100)}`;
        }
      }
      return updatedStock;
    });
  };

  const handleStockSubmit = async (e) => {
    e.preventDefault();
    if (!newStock.name) return;

    // Work out whichever of sell price / profit % was left blank
    const buy = toNum(newStock.buyPrice);
    let profit = toNum(newStock.profitPerc);
    let sell = toNum(newStock.sellPrice);
    if (!sell && buy && profit) sell = round2(buy + (buy * profit) / 100);
    if (!profit && buy && sell) profit = round2(((sell - buy) / buy) * 100);

    const finalStockItem = {
      ...newStock,
      buyPrice: `${currency}${buy}`,
      sellPrice: `${currency}${sell}`,
      profitPerc: `${profit}%`
    };

    setSaving(true);
    try {
      if (editingIndex !== null) {
        const { data, error } = await supabase
          .from('stock')
          .update(stockToDb(finalStockItem))
          .eq('id', stock[editingIndex].dbId)
          .select()
          .single();
        if (error) throw error;

        const updated = [...stock];
        updated[editingIndex] = stockFromDb(data);
        setStock(updated);
        setEditingIndex(null);
      } else {
        const { data, error } = await supabase
          .from('stock')
          .insert([stockToDb(finalStockItem)])
          .select()
          .single();
        if (error) throw error;

        setStock([...stock, stockFromDb(data)]);
      }
      setNewStock({ ...emptyStock, profitPerc: defaultProfit });
    } catch (error) {
      console.error('Error saving stock to database:', error);
      alert('Failed to save stock item: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleEditClick = (index) => {
    setNewStock(stock[index]);
    setEditingIndex(index);
  };

  const handleDeleteClick = async (index) => {
    const target = stock[index];
    if (!window.confirm(`Delete "${target.name}" from stock?`)) return;

    const { error } = await supabase.from('stock').delete().eq('id', target.dbId);
    if (error) {
      alert('Failed to delete stock item: ' + error.message);
      return;
    }

    setStock(stock.filter((_, i) => i !== index));
    if (editingIndex === index) {
      setEditingIndex(null);
      setNewStock({ ...emptyStock, profitPerc: defaultProfit });
    }
  };

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredStock = stock.filter((item) =>
    [item.name, item.id, item.supplier, item.location, item.buyPrice, item.sellPrice, item.profitPerc, item.receiveDate, item.inStock, item.qty]
      .some((value) => String(value ?? '').toLowerCase().includes(normalizedSearch))
  );
  const supplierOptions = [...new Set(stock.map((item) => item.supplier).filter(Boolean))];
  const locationOptions = [...new Set(stock.map((item) => item.location).filter(Boolean))];

  return (
    <div className="frame">
      <h2>Stock Management</h2>
      <p className="subtitle">Edit and Manage your stock here</p>
      <form className="stock-insert-form" onSubmit={handleStockSubmit}>
        <h3>{editingIndex !== null ? '✏ Edit Stock' : '➕ Add New Stock'}</h3>
        <div className="form-grid">
          <input type="text" name="name" placeholder="Product Name" value={newStock.name} onChange={handleInputChange} required />
          <input type="text" name="id" placeholder="Product ID" value={newStock.id} onChange={handleInputChange} required />
          <input type="text" name="supplier" list="stock-suppliers" placeholder="Product Supplier" value={newStock.supplier} onChange={handleInputChange} required />
          <datalist id="stock-suppliers">
            {supplierOptions.map((supplier) => <option key={supplier} value={supplier} />)}
          </datalist>
          <input type="text" name="location" list="stock-locations" placeholder="Product location" value={newStock.location} onChange={handleInputChange} />
          <datalist id="stock-locations">
            {locationOptions.map((location) => <option key={location} value={location} />)}
          </datalist>
          <input type="text" name="buyPrice" placeholder="Buy Price (e.g. 500)" value={newStock.buyPrice} onChange={handleInputChange} required />
          <input type="text" name="sellPrice" placeholder="Sell Price (Optional)" value={newStock.sellPrice} onChange={handleInputChange} />
          <input type="text" name="profitPerc" placeholder="Profit % (e.g. 30)" value={newStock.profitPerc} onChange={handleInputChange} />
          <input type="text" name="receiveDate" placeholder="Received Date" value={newStock.receiveDate} onChange={handleInputChange} required />
          <select name="inStock" value={newStock.inStock} onChange={handleInputChange} required>
            <option value="" disabled>In Stock</option>
            <option value="✔">✔</option>
            <option value="❌">❌</option>
          </select>
          <input type="text" name="qty" placeholder="Item Qty" value={newStock.qty} onChange={handleInputChange} required />
        </div>
        <div className="form-action-btn">
          <button type="submit" className="primary-btn add-row-btn" disabled={saving}>
            {saving ? 'Saving...' : editingIndex !== null ? 'Save Changes' : '+ Insert Stock Row'}
          </button>
          {editingIndex !== null && (
            <button
              type="button"
              className="cancel-btn"
              onClick={() => {
                setEditingIndex(null);
                setNewStock(emptyStock);
              }}
            >
              cancel
            </button>
          )}
        </div>
      </form>

      <input
        className="table-search"
        type="search"
        aria-label="Search stock items"
        placeholder="Search stock by name, ID, supplier, location..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />
      <div className="table-container wide-table">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Product ID</th>
              <th>Supplier</th>
              <th>Location</th>
              <th>Buy Price</th>
              <th>Sell Price</th>
              <th>Profit %</th>
              <th>Receive Date</th>
              <th>In-Stock</th>
              <th>Qty</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredStock.length === 0 ? (
              <tr>
                <td colSpan="11" className="empty-table">
                  {stock.length === 0 ? 'No items added yet.' : 'No stock items match your search.'}
                </td>
              </tr>
            ) : (
              filteredStock.map((item) => {
                const index = stock.indexOf(item);
                return (
                <tr key={item.dbId || index}>
                  <td><strong>{item.name}</strong></td>
                  <td>{item.id}</td>
                  <td>{item.supplier}</td>
                  <td>{item.location}</td>
                  <td>{formatMoney(currency, toNum(item.buyPrice))}</td>
                  <td>{formatMoney(currency, toNum(item.sellPrice))}</td>
                  <td>{item.profitPerc}</td>
                  <td>{item.receiveDate}</td>
                  <td>{item.inStock}</td>
                  <td>{item.qty}</td>
                  <td>
                    <button className="action-btn" onClick={() => handleEditClick(index)}>Edit</button>
                    <button className="action-btn" onClick={() => handleDeleteClick(index)}>Delete</button>
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Stock;
