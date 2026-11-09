import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient'; // Adjust path if needed
import { formatMoney, useAppSettings } from '../settings/settingsContext';
import './order.css';

const ORDER_STATUSES = ['Draft', 'Sent', 'Confirmed', 'Partially received', 'Received', 'Cancelled'];

const pad = (n) => String(n).padStart(2, '0');
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// "R120.50" -> 120.5
const toNum = (v) => {
  const n = parseFloat(String(v ?? '').replace(/[^\d.]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

const slug = (s) => String(s || '').toLowerCase().replace(/\s+/g, '-');

// SUP-001, SUP-002 ... one higher than the biggest number already used
const nextId = (rows, field, prefix) => {
  const biggest = rows.reduce((max, r) => {
    const n = parseInt(String(r[field] ?? '').replace(/\D/g, ''), 10);
    return Number.isFinite(n) ? Math.max(max, n) : max;
  }, 0);
  return `${prefix}-${String(biggest + 1).padStart(3, '0')}`;
};

const blankOrder = (rows = [], orderedBy = '') => ({
  order_id: nextId(rows, 'order_id', 'PO'),
  supplier_id: '',
  ordered_by: orderedBy,
  order_date: todayISO(),
  due_date: '',
  items: [],
  status: 'Draft',
  notes: ''
});

const blankEntry = { stockIndex: '', productid: '', name: '', qty: '1', unit_cost: '' };

const lineTotal = (it) => (Number(it.qty) || 0) * (Number(it.unit_cost) || 0);

function Orders() {
  const { settings } = useAppSettings();
  const money = (amount) => formatMoney(settings.currency, amount);
  const [suppliers, setSuppliers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [stockList, setStockList] = useState([]);
  const [accountName, setAccountName] = useState('');
  const [loading, setLoading] = useState(true);

  // ---- orders
  const [newOrder, setNewOrder] = useState(blankOrder());
  const [entry, setEntry] = useState(blankEntry);
  const [editingOrderId, setEditingOrderId] = useState(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const [orderSearch, setOrderSearch] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const [supRes, ordRes, stockRes, accRes] = await Promise.all([
        supabase.from('suppliers').select('*').order('created_at', { ascending: true }),
        supabase.from('orders').select('*').order('created_at', { ascending: true }),
        supabase.from('stock').select('name, productid, buyprice'),
        supabase.from('account').select('name').maybeSingle()
      ]);
      if (cancelled) return;
      if (supRes.error) console.error('Error loading suppliers:', supRes.error.message);
      if (ordRes.error) console.error('Error loading orders:', ordRes.error.message);
      if (stockRes.error) console.error('Error loading stock:', stockRes.error.message);

      const supplierRows = supRes.data || [];
      const orderRows = ordRes.data || [];
      const name = accRes.data?.name || '';

      setSuppliers(supplierRows);
      setOrders(orderRows);
      setAccountName(name);
      setStockList(
        (stockRes.data || [])
          .filter((s) => s.productid)
          .map((s) => ({ productid: s.productid, name: s.name || '', unit_cost: toNum(s.buyprice) }))
      );
      setNewOrder(blankOrder(orderRows, name));
      setLoading(false);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // =============================================================== orders
  const editingOrder = orders.find((o) => o.id === editingOrderId) || null;
  const selectedSupplier = suppliers.find((s) => s.supplier_id === newOrder.supplier_id) || null;
  const orderTotal = newOrder.items.reduce((sum, it) => sum + lineTotal(it), 0);

  // Active suppliers only, plus whichever supplier this order already uses
  const supplierOptions = suppliers.filter((s) => s.status !== 'Inactive' || s.supplier_id === newOrder.supplier_id);

  const handleOrderInput = (e) => {
    const { name, value } = e.target;
    setNotice('');
    setNewOrder((current) => ({ ...current, [name]: value }));
  };

  const handleEntryStock = (e) => {
    const value = e.target.value;
    if (value === '') {
      setEntry(blankEntry);
    } else if (value === 'custom') {
      setEntry({ ...blankEntry, stockIndex: 'custom' });
    } else {
      const item = stockList[Number(value)];
      setEntry({
        stockIndex: value,
        productid: item.productid,
        name: item.name,
        qty: '1',
        unit_cost: item.unit_cost ? String(item.unit_cost) : ''
      });
    }
  };

  const handleEntryInput = (e) => {
    const { name, value } = e.target;
    setEntry((current) => ({ ...current, [name]: value }));
  };

  const handleAddItem = () => {
    const qty = parseInt(entry.qty, 10);
    const cost = Number(entry.unit_cost);
    if (!entry.productid.trim() || !entry.name.trim()) {
      alert('Pick a stock item, or choose "Custom item" and enter a product ID and name.');
      return;
    }
    if (!(qty > 0)) {
      alert('Quantity must be at least 1.');
      return;
    }
    if (entry.unit_cost === '' || !(cost >= 0)) {
      alert('Please enter the unit cost.');
      return;
    }
    setNewOrder((current) => ({
      ...current,
      items: [
        ...current.items,
        { productid: entry.productid.trim(), name: entry.name.trim(), qty, unit_cost: cost, qty_received: 0 }
      ]
    }));
    setEntry(blankEntry);
  };

  // Pressing Enter in an item box adds the item instead of saving the whole order
  const handleEntryKey = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddItem();
    }
  };

  const handleRemoveItem = (index) => {
    setNewOrder((current) => ({ ...current, items: current.items.filter((_, i) => i !== index) }));
  };

  const resetOrderForm = (rows = orders) => {
    setEditingOrderId(null);
    setEntry(blankEntry);
    setNewOrder(blankOrder(rows, accountName));
  };

  const handleOrderSubmit = async (e) => {
    e.preventDefault();
    setNotice('');

    const supplierName = selectedSupplier?.supplier_name ?? editingOrder?.supplier_name ?? '';
    if (!newOrder.order_id.trim()) {
      alert('Please fill in the Order ID.');
      return;
    }
    if (!newOrder.supplier_id || !supplierName) {
      alert('Please choose who the order goes to. Add them in the Suppliers section first if they are not listed.');
      return;
    }
    if (newOrder.items.length === 0) {
      alert('Add at least one item to the order.');
      return;
    }

    const payload = {
      order_id: newOrder.order_id.trim(),
      supplier_id: newOrder.supplier_id,
      supplier_name: supplierName,
      ordered_by: newOrder.ordered_by.trim() || null,
      order_date: newOrder.order_date || null,
      due_date: newOrder.due_date || null,
      items: newOrder.items,
      total: Math.round(orderTotal * 100) / 100,
      status: newOrder.status,
      sent_at:
        newOrder.status === 'Sent' && !editingOrder?.sent_at
          ? new Date().toISOString()
          : editingOrder?.sent_at ?? null,
      received_date:
        newOrder.status === 'Received'
          ? editingOrder?.received_date || todayISO()
          : editingOrder?.received_date ?? null,
      notes: newOrder.notes.trim() || null
    };

    setSavingOrder(true);
    try {
      const query = editingOrderId
        ? supabase.from('orders').update(payload).eq('id', editingOrderId)
        : supabase.from('orders').insert([payload]);
      const { data, error } = await query.select().single();
      if (error) throw error;

      const updated = editingOrderId ? orders.map((o) => (o.id === editingOrderId ? data : o)) : [...orders, data];
      setOrders(updated);
      setNotice(editingOrderId ? 'Order updated.' : 'Order saved.');
      resetOrderForm(updated);
    } catch (error) {
      console.error('Error saving order:', error);
      if (error.code === '23505') {
        alert('That Order ID is already used. Please pick another one.');
      } else {
        alert('Failed to save order: ' + error.message);
      }
    } finally {
      setSavingOrder(false);
    }
  };

  const handleOrderEdit = (row) => {
    setEditingOrderId(row.id);
    setEntry(blankEntry);
    setNotice('');
    setNewOrder({
      order_id: row.order_id || '',
      supplier_id: row.supplier_id || '',
      ordered_by: row.ordered_by || '',
      order_date: row.order_date || '',
      due_date: row.due_date || '',
      items: Array.isArray(row.items) ? row.items : [],
      status: row.status || 'Draft',
      notes: row.notes || ''
    });
    window.scrollTo({ top: document.getElementById('orders-section')?.offsetTop || 0, behavior: 'smooth' });
  };

  const handleOrderDelete = async (row) => {
    if (!window.confirm(`Delete order "${row.order_id}"?`)) return;
    const { error } = await supabase.from('orders').delete().eq('id', row.id);
    if (error) {
      alert('Failed to delete order: ' + error.message);
      return;
    }
    const remaining = orders.filter((o) => o.id !== row.id);
    setOrders(remaining);
    if (editingOrderId === row.id) resetOrderForm(remaining);
  };

  // Opens the user's own mail program with the order written out
  const mailtoFor = (order) => {
    const supplier = suppliers.find((s) => s.supplier_id === order.supplier_id);
    const items = Array.isArray(order.items) ? order.items : [];
    const lines = items.map((it) => `- ${it.name} (${it.productid}) x ${it.qty} @ ${money(it.unit_cost)}`);
    const body = [
      `Order: ${order.order_id}`,
      order.order_date ? `Order date: ${order.order_date}` : '',
      order.due_date ? `Needed by: ${order.due_date}` : '',
      '',
      ...lines,
      '',
      `Total: ${money(order.total)}`,
      order.notes ? `\nNotes: ${order.notes}` : '',
      order.ordered_by ? `\nOrdered by: ${order.ordered_by}` : ''
    ].join('\n');
    return `mailto:${supplier?.supplier_email || ''}?subject=${encodeURIComponent('Order ' + order.order_id)}&body=${encodeURIComponent(body)}`;
  };

  const normalizedOrderSearch = orderSearch.trim().toLowerCase();
  const filteredOrders = orders.filter((o) =>
    [o.order_id, o.supplier_id, o.supplier_name, o.ordered_by, o.order_date, o.due_date, o.status, o.notes]
      .some((v) => String(v ?? '').toLowerCase().includes(normalizedOrderSearch))
  );

  const openOrders = orders.filter((o) => ['draft', 'sent', 'confirmed', 'partially received'].includes(String(o.status).toLowerCase()));
  const openTotal = openOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);

  return (
    <div className="frame ord-window">
      <h2>Orders</h2>
      <p className="subtitle">Order stock from your saved suppliers or send it to head office. Add suppliers in the Suppliers tab.</p>

      {notice && <p className="ord-notice">{notice}</p>}


      {/* ===================================================== Orders */}
      <section className="ord-section" id="orders-section">
        <h3 className="ord-section-title">Orders</h3>
        <div className="ord-summary">
          <span><strong>{orders.length}</strong> orders</span>
          <span><strong>{openOrders.length}</strong> open</span>
          <span>Open order value: <strong>{money(openTotal)}</strong></span>
        </div>

        <form className="ord-form" onSubmit={handleOrderSubmit}>
          <h4>{editingOrderId ? '✏️ Edit Order' : '🛒 Create New Order'}</h4>
          <div className="ord-grid">
            <input type="text" name="order_id" placeholder="Order ID" value={newOrder.order_id} onChange={handleOrderInput} required />

            <select name="supplier_id" value={newOrder.supplier_id} onChange={handleOrderInput} required>
              <option value="" disabled>Order from / send to...</option>
              {supplierOptions.map((s) => (
                <option key={s.id} value={s.supplier_id}>
                  {s.supplier_name} ({s.supplier_id}){s.supplier_type === 'Headquarters' ? ' — Head office' : ''}
                </option>
              ))}
              {newOrder.supplier_id && !selectedSupplier && (
                <option value={newOrder.supplier_id}>{editingOrder?.supplier_name || newOrder.supplier_id} (removed)</option>
              )}
            </select>

            <input type="text" name="ordered_by" placeholder="Ordered by" value={newOrder.ordered_by} onChange={handleOrderInput} />

            <label className="ord-field">
              <span>Order date</span>
              <input type="date" name="order_date" value={newOrder.order_date} onChange={handleOrderInput} />
            </label>
            <label className="ord-field">
              <span>Needed by (due date)</span>
              <input type="date" name="due_date" value={newOrder.due_date} onChange={handleOrderInput} />
            </label>

            <select name="status" value={newOrder.status} onChange={handleOrderInput}>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>Status: {s}</option>
              ))}
            </select>

            <input type="text" name="notes" placeholder="Notes (optional)" value={newOrder.notes} onChange={handleOrderInput} />
          </div>

          <div className="ord-items-box">
            <h5>Items to order</h5>
            <div className="ord-item-entry">
              <select value={entry.stockIndex} onChange={handleEntryStock} aria-label="Stock item">
                <option value="">Select a stock item...</option>
                {stockList.map((item, index) => (
                  <option key={`${item.productid}-${index}`} value={index}>
                    {item.name} ({item.productid})
                  </option>
                ))}
                <option value="custom">Custom item (not in stock list)...</option>
              </select>
              {entry.stockIndex === 'custom' && (
                <>
                  <input type="text" name="productid" placeholder="Product ID" value={entry.productid} onChange={handleEntryInput} onKeyDown={handleEntryKey} />
                  <input type="text" name="name" placeholder="Product Name" value={entry.name} onChange={handleEntryInput} onKeyDown={handleEntryKey} />
                </>
              )}
              <input type="number" min="1" step="1" name="qty" placeholder="Qty" aria-label="Quantity" value={entry.qty} onChange={handleEntryInput} onKeyDown={handleEntryKey} />
              <input type="number" min="0" step="0.01" name="unit_cost" placeholder="Unit cost (R)" aria-label="Unit cost" value={entry.unit_cost} onChange={handleEntryInput} onKeyDown={handleEntryKey} />
              <button type="button" className="ord-btn add-item" onClick={handleAddItem}>+ Add Item</button>
            </div>

            {newOrder.items.length > 0 && (
              <ul className="ord-items-list">
                {newOrder.items.map((it, idx) => (
                  <li key={idx}>
                    <span>
                      <strong>{it.name}</strong> ({it.productid}) — {it.qty} × {money(it.unit_cost)} = {money(lineTotal(it))}
                    </span>
                    <button type="button" className="ord-btn delete" onClick={() => handleRemoveItem(idx)} aria-label={`Remove ${it.name}`}>❌</button>
                  </li>
                ))}
              </ul>
            )}
            <p className="ord-total">Order total: <strong>{money(orderTotal)}</strong></p>
          </div>

          <div className="ord-actions">
            <button type="submit" className="primary-btn add-row-btn" disabled={savingOrder}>
              {savingOrder ? 'Saving...' : editingOrderId ? 'Save Changes' : '+ Save Order'}
            </button>
            {editingOrderId && (
              <button type="button" className="cancel-btn" onClick={() => resetOrderForm()} disabled={savingOrder}>
                Cancel
              </button>
            )}
          </div>
          {!loading && suppliers.length === 0 && (
            <p className="ord-hint">No suppliers saved yet. Add one in the Suppliers tab before creating an order.</p>
          )}
        </form>

        <input
          className="ord-search"
          type="search"
          aria-label="Search orders"
          placeholder="Search orders by ID, supplier, status..."
          value={orderSearch}
          onChange={(e) => setOrderSearch(e.target.value)}
        />

        <div className="ord-table-wrap">
          <table className="ord-table orders-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Supplier</th>
                <th>Ordered by</th>
                <th>Order date</th>
                <th>Needed by</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="9" className="ord-empty">Loading...</td></tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan="9" className="ord-empty">
                    {orders.length === 0 ? 'No orders yet.' : 'No orders match your search.'}
                  </td>
                </tr>
              ) : (
                filteredOrders.map((o) => {
                  const items = Array.isArray(o.items) ? o.items : [];
                  const supplier = suppliers.find((s) => s.supplier_id === o.supplier_id);
                  return (
                    <tr key={o.id}>
                      <td><strong>{o.order_id}</strong></td>
                      <td>
                        {o.supplier_name}
                        {supplier?.supplier_type === 'Headquarters' && <span className="ord-badge headquarters ord-inline">HQ</span>}
                        <br />
                        <small className="ord-sub">{o.supplier_id}</small>
                      </td>
                      <td>{o.ordered_by || '—'}</td>
                      <td>{o.order_date || '—'}</td>
                      <td>{o.due_date || '—'}</td>
                      <td title={items.map((it) => `${it.name} × ${it.qty}`).join('\n')}>
                        {items.length} {items.length === 1 ? 'item' : 'items'}
                      </td>
                      <td>{money(o.total)}</td>
                      <td><span className={`ord-badge ${slug(o.status)}`}>{o.status}</span></td>
                      <td>
                        <button type="button" className="ord-btn" onClick={() => handleOrderEdit(o)}>Edit</button>
                        <a className="ord-btn" href={mailtoFor(o)} title={supplier?.supplier_email ? `Email ${supplier.supplier_email}` : 'No email saved for this supplier'}>✉️ Email</a>
                        <button type="button" className="ord-btn delete" onClick={() => handleOrderDelete(o)}>Delete</button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default Orders;