import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '../../supabaseClient'; // Adjust path if needed
import { formatMoney, useAppSettings } from '../settings/settingsContext';
import './returns.css';

const REASONS = ['Faulty / damaged', 'Wrong item sent', 'Not as described', 'Ordered by mistake', 'Other'];
const CONDITIONS = ['Resellable', 'Damaged'];
const STATUSES = ['Pending', 'Approved', 'Received', 'Refunded', 'Rejected'];

const pad = (n) => String(n).padStart(2, '0');
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const getItemQty = (item) => Math.max(1, parseInt(item.item_qty, 10) || 1);

// RET-001, RET-002 ... one higher than the biggest number already used
const nextReturnId = (rows) => {
  const biggest = rows.reduce((max, r) => {
    const n = parseInt(String(r.return_id ?? '').replace(/\D/g, ''), 10);
    return Number.isFinite(n) ? Math.max(max, n) : max;
  }, 0);
  return `RET-${String(biggest + 1).padStart(3, '0')}`;
};

const blankReturn = (rows = []) => ({
  return_id: nextReturnId(rows),
  invoice_id: '',
  client_id: '',
  client_name: '',
  product_id: '',
  product_name: '',
  qty: '1',
  reason: '',
  condition: 'Resellable',
  restock: true,
  refund_amount: '',
  return_date: todayISO(),
  status: 'Pending'
});

// Returns loads its own invoices and clients, so it works even if KStock.jsx passes nothing.
// The `invoices` prop is only used as a fallback if loading them fails.
function Returns({ invoices: invoicesProp = [] }) {
  const { settings } = useAppSettings();
  const money = (amount) => formatMoney(settings.currency, amount);
  const [returns, setReturns] = useState([]);
  const [invoices, setInvoices] = useState(invoicesProp);
  const [clients, setClients] = useState([]);
  const [stockIds, setStockIds] = useState([]); // product IDs that exist in this user's stock
  const [newReturn, setNewReturn] = useState(blankReturn());
  const [itemIndex, setItemIndex] = useState(''); // which line of the chosen invoice is being returned
  const [editingId, setEditingId] = useState(null); // database id of the return being edited
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const [retRes, stockRes, invRes, clientRes] = await Promise.all([
        supabase.from('returns').select('*').order('created_at', { ascending: true }),
        supabase.from('stock').select('productid'),
        supabase.from('invoices').select('*').order('created_at', { ascending: true }),
        supabase.from('clients').select('name, client_id')
      ]);
      if (cancelled) return;
      if (retRes.error) console.error('Error loading returns:', retRes.error.message);
      if (stockRes.error) console.error('Error loading stock IDs:', stockRes.error.message);
      if (invRes.error) console.error('Error loading invoices:', invRes.error.message);
      if (clientRes.error) console.error('Error loading clients:', clientRes.error.message);

      const rows = retRes.data || [];
      setReturns(rows);
      setStockIds((stockRes.data || []).map((s) => s.productid).filter(Boolean));
      if (!invRes.error) setInvoices(invRes.data || []);
      setClients(clientRes.data || []);
      setNewReturn(blankReturn(rows));
      setLoading(false);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const editingRow = returns.find((r) => r.id === editingId) || null;
  const locked = Boolean(editingRow?.restocked); // already added back to stock: product, qty, condition are fixed

  // ---- the chosen invoice and its lines
  const selectedInvoice = invoices.find((inv) => inv.invoice_id === newReturn.invoice_id) || null;
  const invoiceItems = Array.isArray(selectedInvoice?.items) ? selectedInvoice.items : [];
  const selectedItem = itemIndex === '' ? null : invoiceItems[Number(itemIndex)] || null;

  // Once a client is typed or picked, the invoice list narrows to that client's invoices
  const clientIdKey = newReturn.client_id.trim().toLowerCase();
  const clientNameKey = newReturn.client_name.trim().toLowerCase();
  const invoicesOfClient = invoices.filter((inv) =>
    clientIdKey
      ? String(inv.client_id ?? '').trim().toLowerCase() === clientIdKey
      : String(inv.client_name ?? '').trim().toLowerCase() === clientNameKey
  );
  let invoiceOptions = (clientIdKey || clientNameKey) && invoicesOfClient.length > 0 ? invoicesOfClient : invoices;
  if (selectedInvoice && !invoiceOptions.includes(selectedInvoice)) invoiceOptions = [selectedInvoice, ...invoiceOptions];

  // How many of this product on this invoice have already come back (rejected returns don't count)
  const alreadyReturned = (invoiceId, productId) =>
    returns
      .filter(
        (r) =>
          r.invoice_id === invoiceId &&
          r.product_id === productId &&
          r.id !== editingId &&
          String(r.status).toLowerCase() !== 'rejected'
      )
      .reduce((sum, r) => sum + (Number(r.qty) || 0), 0);

  const returnableFor = (item) =>
    getItemQty(item) - alreadyReturned(selectedInvoice?.invoice_id, item.productId);

  const productInStock = stockIds.includes(newReturn.product_id);
  const canRestock = newReturn.condition === 'Resellable' && productInStock;

  // ---- form handling
  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setNotice('');

    // Typing a known client name (or ID) fills in the other one, like the Invoices form
    if (name === 'client_name' || name === 'client_id') {
      const field = name === 'client_name' ? 'name' : 'client_id';
      const other = name === 'client_name' ? 'client_id' : 'client_name';
      const key = value.trim().toLowerCase();
      const match = key ? clients.find((c) => String(c[field] ?? '').trim().toLowerCase() === key) : null;

      setNewReturn((current) => {
        if (match) return { ...current, client_name: match.name || '', client_id: match.client_id || '' };
        // Not a known client any more: clear the other box only if it was filled in automatically
        const wasAutoFilled = clients.some(
          (c) => c.name === current.client_name && c.client_id === current.client_id
        );
        return { ...current, [name]: value, [other]: wasAutoFilled ? '' : current[other] };
      });
      return;
    }

    if (name === 'invoice_id') {
      const invoice = invoices.find((inv) => inv.invoice_id === value);
      setItemIndex('');
      setNewReturn((current) => ({
        ...current,
        invoice_id: value,
        client_id: invoice ? invoice.client_id || '' : current.client_id,
        client_name: invoice ? invoice.client_name || '' : current.client_name,
        product_id: '',
        product_name: '',
        qty: '1',
        refund_amount: ''
      }));
      return;
    }

    if (name === 'qty') {
      setNewReturn((current) => {
        const unit = selectedItem ? Number(selectedItem.price) || 0 : null;
        const qty = parseInt(value, 10);
        return {
          ...current,
          qty: value,
          refund_amount: unit !== null && qty > 0 ? String(Math.round(unit * qty * 100) / 100) : current.refund_amount
        };
      });
      return;
    }

    setNewReturn((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleItemChange = (e) => {
    const value = e.target.value;
    setItemIndex(value);
    setNotice('');
    const item = value === '' ? null : invoiceItems[Number(value)];
    if (!item) {
      setNewReturn((current) => ({ ...current, product_id: '', product_name: '', qty: '1', refund_amount: '' }));
      return;
    }
    const qty = 1;
    setNewReturn((current) => ({
      ...current,
      product_id: item.productId || '',
      product_name: item.productName || '',
      qty: String(qty),
      refund_amount: String(Math.round((Number(item.price) || 0) * qty * 100) / 100)
    }));
  };

  const resetForm = (rows = returns) => {
    setEditingId(null);
    setItemIndex('');
    setNewReturn(blankReturn(rows));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNotice('');

    const qty = parseInt(newReturn.qty, 10);
    if (!newReturn.return_id.trim() || !newReturn.product_id.trim() || !newReturn.product_name.trim()) {
      alert('Please fill in the Return ID and the product.');
      return;
    }
    if (!(qty > 0)) {
      alert('Quantity must be at least 1.');
      return;
    }
    if (selectedInvoice && selectedItem) {
      const left = returnableFor(selectedItem);
      if (qty > left) {
        alert(`Only ${Math.max(left, 0)} of this product can still be returned on invoice ${selectedInvoice.invoice_id}.`);
        return;
      }
    }

    const payload = {
      return_id: newReturn.return_id.trim(),
      invoice_id: newReturn.invoice_id || null,
      client_id: newReturn.client_id || null,
      client_name: newReturn.client_name || null,
      product_id: newReturn.product_id.trim(),
      product_name: newReturn.product_name.trim(),
      qty,
      reason: newReturn.reason || null,
      condition: newReturn.condition,
      // a return that was already added back to stock keeps its original restock flag
      restock: locked ? Boolean(editingRow.restock) : canRestock && newReturn.restock,
      refund_amount: Number(newReturn.refund_amount) || 0,
      return_date: newReturn.return_date || null,
      status: newReturn.status
    };

    setSaving(true);
    try {
      const query = editingId
        ? supabase.from('returns').update(payload).eq('id', editingId)
        : supabase.from('returns').insert([payload]);
      const { data, error } = await query.select().single();
      if (error) throw error;

      const updated = editingId ? returns.map((r) => (r.id === editingId ? data : r)) : [...returns, data];
      setReturns(updated);

      if (data.restocked && !editingRow?.restocked) {
        setNotice(`${data.qty} × ${data.product_name} added back to stock.`);
      } else {
        setNotice(editingId ? 'Return updated.' : 'Return saved.');
      }
      resetForm(updated);
    } catch (error) {
      console.error('Error saving return:', error);
      if (error.code === '23505') {
        alert('That Return ID is already used. Please pick another one.');
      } else {
        alert('Failed to save return: ' + error.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleEditClick = (row) => {
    const invoice = invoices.find((inv) => inv.invoice_id === row.invoice_id);
    const items = Array.isArray(invoice?.items) ? invoice.items : [];
    const idx = items.findIndex((it) => it.productId === row.product_id);

    setEditingId(row.id);
    setItemIndex(idx >= 0 ? String(idx) : '');
    setNotice('');
    setNewReturn({
      return_id: row.return_id || '',
      invoice_id: row.invoice_id || '',
      client_id: row.client_id || '',
      client_name: row.client_name || '',
      product_id: row.product_id || '',
      product_name: row.product_name || '',
      qty: String(row.qty ?? '1'),
      reason: row.reason || '',
      condition: row.condition || 'Resellable',
      restock: Boolean(row.restock),
      refund_amount: row.refund_amount == null ? '' : String(row.refund_amount),
      return_date: row.return_date || '',
      status: row.status || 'Pending'
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteClick = async (row) => {
    const warning = row.restocked
      ? `\n\nThis return already added ${row.qty} unit(s) back to stock. Deleting it will NOT remove them from stock.`
      : '';
    if (!window.confirm(`Delete return "${row.return_id}"?${warning}`)) return;

    const { error } = await supabase.from('returns').delete().eq('id', row.id);
    if (error) {
      alert('Failed to delete return: ' + error.message);
      return;
    }
    const remaining = returns.filter((r) => r.id !== row.id);
    setReturns(remaining);
    if (editingId === row.id) resetForm(remaining);
  };

  // ---- table
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredReturns = returns.filter((r) =>
    [r.return_id, r.invoice_id, r.client_id, r.client_name, r.product_id, r.product_name, r.reason, r.condition, r.status]
      .some((value) => String(value ?? '').toLowerCase().includes(normalizedSearch))
  );

  const totalRefunded = useMemo(
    () =>
      returns
        .filter((r) => String(r.status).toLowerCase() === 'refunded')
        .reduce((sum, r) => sum + (Number(r.refund_amount) || 0), 0),
    [returns]
  );
  const openCount = returns.filter((r) => ['pending', 'approved'].includes(String(r.status).toLowerCase())).length;

  return (
    <div className="frame returns-window">
      <h2>Returns Management</h2>
      <p className="subtitle">Record returned stock, refunds, and whether the items go back on the shelf.</p>

      <div className="returns-summary">
        <span>
          <strong>{returns.length}</strong> returns
        </span>
        <span>
          <strong>{openCount}</strong> open
        </span>
        <span>
          Refunded so far: <strong>{money(totalRefunded)}</strong>
        </span>
      </div>

      {notice && <p className="returns-notice">{notice}</p>}

      <form className="returns-form" onSubmit={handleSubmit}>
        <h3>{editingId ? '✏️ Edit Return' : '↩️ Record a Return'}</h3>
        {locked && (
          <p className="returns-hint">
            This return has already been added back to stock, so its product, quantity and condition are locked. You can still
            change the status, reason, refund and date.
          </p>
        )}

        <div className="returns-grid">
          <input type="text" name="return_id" placeholder="Return ID" value={newReturn.return_id} onChange={handleInputChange} required />

          <select name="invoice_id" value={newReturn.invoice_id} onChange={handleInputChange} disabled={locked}>
            <option value="">No invoice (manual return)</option>
            {invoiceOptions.map((inv) => (
              <option key={inv.id || inv.invoice_id} value={inv.invoice_id}>
                {inv.invoice_id} — {inv.client_name}
              </option>
            ))}
          </select>

          <input type="text" name="client_name" list="returns-client-names" placeholder="Client Name" value={newReturn.client_name} onChange={handleInputChange} />
          <datalist id="returns-client-names">
            {[...new Set(clients.map((c) => c.name).filter(Boolean))].map((name) => <option key={name} value={name} />)}
          </datalist>
          <input type="text" name="client_id" list="returns-client-ids" placeholder="Client ID" value={newReturn.client_id} onChange={handleInputChange} />
          <datalist id="returns-client-ids">
            {[...new Set(clients.map((c) => c.client_id).filter(Boolean))].map((id) => <option key={id} value={id} />)}
          </datalist>

          {selectedInvoice && invoiceItems.length > 0 ? (
            <select value={itemIndex} onChange={handleItemChange} disabled={locked} required>
              <option value="">Select the product being returned...</option>
              {invoiceItems.map((item, index) => (
                <option key={`${item.productId}-${index}`} value={index}>
                  {item.productName} ({item.productId}) — can return {Math.max(returnableFor(item), 0)} of {getItemQty(item)}
                </option>
              ))}
            </select>
          ) : (
            <>
              <input type="text" name="product_id" placeholder="Product ID" value={newReturn.product_id} onChange={handleInputChange} disabled={locked} required />
              <input type="text" name="product_name" placeholder="Product Name" value={newReturn.product_name} onChange={handleInputChange} disabled={locked} required />
            </>
          )}

          <input type="number" min="1" step="1" name="qty" placeholder="Qty returned" value={newReturn.qty} onChange={handleInputChange} disabled={locked} required />

          <select name="reason" value={newReturn.reason} onChange={handleInputChange} required>
            <option value="" disabled>Reason for return</option>
            {REASONS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>

          <select name="condition" value={newReturn.condition} onChange={handleInputChange} disabled={locked}>
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>Condition: {c}</option>
            ))}
          </select>

          <input type="number" min="0" step="0.01" name="refund_amount" placeholder={`Refund amount (${settings.currency || 'R'})`} value={newReturn.refund_amount} onChange={handleInputChange} />

          <input type="date" name="return_date" value={newReturn.return_date} onChange={handleInputChange} />

          <select name="status" value={newReturn.status} onChange={handleInputChange}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>Status: {s}</option>
            ))}
          </select>
        </div>

        {!loading && invoices.length === 0 && (
          <p className="returns-hint">
            No invoices found yet. Create one in the Invoices tab, or record a manual return with no invoice.
          </p>
        )}

        <label className={canRestock ? 'returns-check' : 'returns-check disabled'}>
          <input
            type="checkbox"
            name="restock"
            checked={canRestock && newReturn.restock}
            disabled={!canRestock || locked}
            onChange={handleInputChange}
          />
          Add back to stock
        </label>
        <p className="returns-hint">
          {newReturn.condition !== 'Resellable'
            ? 'Damaged items are not added back to stock.'
            : !newReturn.product_id
              ? 'Pick or type the product to see whether it can go back into stock.'
              : !productInStock
                ? 'This product is not in your Stock list, so it cannot be added back automatically.'
                : 'Units are added back to stock when the status becomes Received or Refunded (only once).'}
        </p>

        <div className="returns-actions">
          <button type="submit" className="primary-btn add-row-btn" disabled={saving}>
            {saving ? 'Saving...' : editingId ? 'Save Changes' : '+ Save Return'}
          </button>
          {editingId && (
            <button type="button" className="cancel-btn" onClick={() => resetForm()} disabled={saving}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <input
        className="returns-search"
        type="search"
        aria-label="Search returns"
        placeholder="Search returns by ID, invoice, client, product, status..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />

      <div className="returns-table-wrap">
        <table className="returns-table">
          <thead>
            <tr>
              <th>Return</th>
              <th>Invoice</th>
              <th>Client</th>
              <th>Product</th>
              <th>Qty</th>
              <th>Reason</th>
              <th>Condition</th>
              <th>Refund</th>
              <th>Date</th>
              <th>Status</th>
              <th>Stock</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="12" className="returns-empty">Loading...</td>
              </tr>
            ) : filteredReturns.length === 0 ? (
              <tr>
                <td colSpan="12" className="returns-empty">
                  {returns.length === 0 ? 'No returns recorded yet.' : 'No returns match your search.'}
                </td>
              </tr>
            ) : (
              filteredReturns.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.return_id}</strong></td>
                  <td>{r.invoice_id || '—'}</td>
                  <td>
                    {r.client_name || '—'}
                    {r.client_id && (
                      <>
                        <br />
                        <small className="returns-sub">ID: {r.client_id}</small>
                      </>
                    )}
                  </td>
                  <td>
                    {r.product_name}
                    <br />
                    <small className="returns-sub">{r.product_id}</small>
                  </td>
                  <td>{r.qty}</td>
                  <td>{r.reason}</td>
                  <td>{r.condition}</td>
                  <td>{money(r.refund_amount)}</td>
                  <td>{r.return_date}</td>
                  <td>
                    <span className={`returns-badge ${String(r.status || 'pending').toLowerCase()}`}>{r.status}</span>
                  </td>
                  <td>{r.restocked ? '✔ Added back' : r.restock && r.condition === 'Resellable' ? 'Waiting' : '—'}</td>
                  <td>
                    <button type="button" className="returns-btn" onClick={() => handleEditClick(r)}>Edit</button>
                    <button type="button" className="returns-btn delete" onClick={() => handleDeleteClick(r)}>Delete</button>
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

export default Returns;