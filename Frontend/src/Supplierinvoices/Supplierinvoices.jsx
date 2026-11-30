import React, { useState } from 'react';
import { useSupplierInvoices, lineTotal, itemsTotalOf } from './useSupplierInvoices.js';
import { formatMoney, useAppSettings } from '../settings/settingsContext';
import './suppliersInvoices.css';
import '../invoices/invoices.css'; // the preview reuses the invoice preview styles

const STATUSES = ['Unpaid', 'Paid'];
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['pdf', 'png', 'jpg', 'jpeg'];

const pad = (n) => String(n).padStart(2, '0');
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const extensionOf = (name) => String(name || '').split('.').pop().toLowerCase();

const blankInvoice = () => ({
  invoice_no: '',
  supplier_id: '',
  order_id: '',
  invoice_date: todayISO(),
  due_date: '',
  items: [],
  status: 'Unpaid',
  paid_date: '',
  notes: ''
});

// pick: '' = nothing chosen, 'custom' = custom item, otherwise the position of the item in the linked order
const blankEntry = { pick: '', productid: '', name: '', qty: '1', unit_cost: '' };
const unitsOf = (items) => (Array.isArray(items) ? items.reduce((sum, it) => sum + (Number(it.qty) || 0), 0) : 0);

// invoices with items always show the total worked out from those items
const totalOf = (inv) => (Array.isArray(inv.items) && inv.items.length > 0 ? itemsTotalOf(inv.items) : Number(inv.total) || 0);

const isOverdue = (inv) => String(inv.status).toLowerCase() === 'unpaid' && inv.due_date && inv.due_date < todayISO();

// Bills received from suppliers (what YOU owe). Client invoices live in invoices.jsx.
function SupplierInvoices() {
  const { invoices, suppliers, orders, loading, error, saveInvoice, markPaid, deleteInvoice, getFileUrl } =
    useSupplierInvoices();
  const { settings } = useAppSettings();
  const money = (amount) => formatMoney(settings.currency, amount);

  // state
  const [newInvoice, setNewInvoice] = useState(blankInvoice());
  const [file, setFile] = useState(null);
  const [fileKey, setFileKey] = useState(0); // changing this clears the file picker
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState(null); // invoice open in the preview window
  const [entry, setEntry] = useState(blankEntry); // the item being typed in

  // derived
  const editingRow = invoices.find((i) => i.id === editingId) || null;
  const selectedSupplier = suppliers.find((s) => s.supplier_id === newInvoice.supplier_id) || null;
  const ordersOfSupplier = orders.filter((o) => o.supplier_id === newInvoice.supplier_id);
  // the invoice in the preview, with its supplier and the lines of its linked order
  const selectedRow = invoices.find((i) => i.id === selectedId) || null;
  const previewSupplier = suppliers.find((s) => s.supplier_id === selectedRow?.supplier_id) || null;
  const previewOrder = orders.find((o) => o.order_id === selectedRow?.order_id && o.supplier_id === selectedRow?.supplier_id) || null;
  const ownItems = Array.isArray(selectedRow?.items) ? selectedRow.items : [];
  const previewItems = ownItems.length > 0 ? ownItems : Array.isArray(previewOrder?.items) ? previewOrder.items : [];
  const supplierOptions = suppliers.filter((s) => s.status !== 'Inactive' || s.supplier_id === newInvoice.supplier_id);

  // the total is worked out from the items (qty x price of each)
  const itemsTotal = itemsTotalOf(newInvoice.items);
  const linkedOrder = ordersOfSupplier.find((o) => o.order_id === newInvoice.order_id) || null;
  const linkedOrderItems = Array.isArray(linkedOrder?.items) ? linkedOrder.items : [];

  // With a linked order, items are picked from that order (or entered as a custom item).
  // Without one, every item is a custom item.
  const isCustomEntry = linkedOrderItems.length === 0 || entry.pick === 'custom';
  const entryReady = isCustomEntry || entry.pick !== '';

  // handlers
  const handleEntryPick = (e) => {
    const value = e.target.value;
    if (value === '') {
      setEntry(blankEntry);
    } else if (value === 'custom') {
      setEntry({ ...blankEntry, pick: 'custom' });
    } else {
      const it = linkedOrderItems[Number(value)];
      setEntry({
        pick: value,
        productid: it.productid || '',
        name: it.name || '',
        qty: String(Number(it.qty) || 1),
        unit_cost: it.unit_cost == null ? '' : String(it.unit_cost)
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
    if (!entryReady) {
      alert('Pick an item from the order, or choose a custom item.');
      return;
    }
    if (!entry.productid.trim() || !entry.name.trim()) {
      alert('Please enter the item ID and the item name.');
      return;
    }
    if (!(qty > 0)) {
      alert('Quantity must be at least 1.');
      return;
    }
    if (entry.unit_cost === '' || !(cost >= 0)) {
      alert('Please enter the item price.');
      return;
    }
    setNewInvoice((current) => ({
      ...current,
      items: [...current.items, { productid: entry.productid.trim(), name: entry.name.trim(), qty, unit_cost: cost }]
    }));
    setEntry(blankEntry);
  };

  // Pressing Enter in an item box adds the item instead of saving the whole invoice
  const handleEntryKey = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddItem();
    }
  };

  const handleRemoveItem = (index) => {
    setNewInvoice((current) => ({ ...current, items: current.items.filter((_, i) => i !== index) }));
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNotice('');

    if (name === 'supplier_id') {
      setEntry(blankEntry);
      setNewInvoice((current) => ({ ...current, supplier_id: value, order_id: '' }));
      return;
    }
    if (name === 'order_id') {
      setEntry(blankEntry);
      setNewInvoice((current) => ({ ...current, order_id: value }));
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
    setEntry(blankEntry);
    setNewInvoice(blankInvoice());
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNotice('');

    const supplierName = selectedSupplier?.supplier_name ?? editingRow?.supplier_name ?? '';
    if (!newInvoice.invoice_no.trim()) {
      alert("Please enter the supplier's invoice number.");
      return;
    }
    if (!newInvoice.supplier_id || !supplierName) {
      alert('Please choose the supplier. Add suppliers in the Suppliers tab first if they are not listed.');
      return;
    }
    if (newInvoice.items.length === 0) {
      alert('Please add at least one item. The invoice total is worked out from the items.');
      return;
    }

    const paid = newInvoice.status === 'Paid';
    const payload = {
      invoice_no: newInvoice.invoice_no.trim(),
      supplier_id: newInvoice.supplier_id,
      supplier_name: supplierName,
      order_id: newInvoice.order_id || null,
      invoice_date: newInvoice.invoice_date || null,
      due_date: newInvoice.due_date || null,
      items: newInvoice.items,
      total: itemsTotal,
      status: newInvoice.status,
      paid_date: paid ? newInvoice.paid_date || todayISO() : null,
      notes: newInvoice.notes.trim() || null
    };

    setSaving(true);
    const saved = await saveInvoice(payload, file, editingId);
    setSaving(false);
    if (!saved) return;

    setNotice(editingId ? 'Supplier invoice updated.' : 'Supplier invoice saved.');
    resetForm();
  };

  const handleEditClick = (row) => {
    setEditingId(row.id);
    setFile(null);
    setFileKey((k) => k + 1);
    setNotice('');
    setSelectedId(null);
    setEntry(blankEntry);
    setNewInvoice({
      invoice_no: row.invoice_no || '',
      supplier_id: row.supplier_id || '',
      order_id: row.order_id || '',
      invoice_date: row.invoice_date || '',
      due_date: row.due_date || '',
      items: Array.isArray(row.items) ? row.items : [],
      status: row.status || 'Unpaid',
      paid_date: row.paid_date || '',
      notes: row.notes || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMarkPaid = async (row) => {
    setNotice('');
    await markPaid(row);
  };

  const handleDeleteClick = async (row) => {
    const fileNote = row.file_path ? '\n\nThe uploaded file will be deleted too.' : '';
    if (!window.confirm(`Delete supplier invoice "${row.invoice_no}"?${fileNote}`)) return;

    const ok = await deleteInvoice(row);
    if (ok && selectedId === row.id) setSelectedId(null);
    if (ok && editingId === row.id) resetForm();
  };

  // Open the tab first (so the browser allows it), then point it at the signed link
  const handleViewFile = async (row) => {
    const tab = window.open('', '_blank');
    const url = await getFileUrl(row);
    if (!url) {
      if (tab) tab.close();
      return;
    }
    if (tab) {
      tab.location.href = url;
    } else {
      window.open(url, '_blank');
    }
  };

  const closePreview = () => setSelectedId(null);
  const handlePrint = () => window.print();

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredInvoices = invoices.filter((i) =>
    [i.invoice_no, i.supplier_id, i.supplier_name, i.order_id, i.invoice_date, i.due_date, i.status, i.file_name, i.notes]
      .some((v) => String(v ?? '').toLowerCase().includes(normalizedSearch))
  );

  const unpaid = invoices.filter((i) => String(i.status).toLowerCase() === 'unpaid');
  const unpaidTotal = unpaid.reduce((sum, i) => sum + totalOf(i), 0);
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

      {error && <p role="alert" className="form-error">{error}</p>}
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

        <div className="sinv-items-box">
          <h4>Items on this invoice</h4>
          <div className="sinv-item-entry" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {linkedOrderItems.length > 0 && (
              <select value={entry.pick} onChange={handleEntryPick} aria-label="Item from the linked order">
                <option value="">Select an item from order {linkedOrder.order_id}...</option>
                {linkedOrderItems.map((it, index) => (
                  <option key={`${it.productid}-${index}`} value={index}>
                    {it.name} ({it.productid}) — {it.qty} × {money(it.unit_cost)}
                  </option>
                ))}
                <option value="custom">Custom item (not on the order)...</option>
              </select>
            )}

            {isCustomEntry && (
              <>
                <input type="text" name="productid" placeholder="Item ID" value={entry.productid} onChange={handleEntryInput} onKeyDown={handleEntryKey} />
                <input type="text" name="name" placeholder="Item name" value={entry.name} onChange={handleEntryInput} onKeyDown={handleEntryKey} />
              </>
            )}

            {entryReady && (
              <>
                <input type="number" min="1" step="1" name="qty" placeholder="Qty" aria-label="Quantity" value={entry.qty} onChange={handleEntryInput} onKeyDown={handleEntryKey} />
                <input type="number" min="0" step="0.01" name="unit_cost" placeholder={`Price (${settings.currency || 'R'})`} aria-label="Item price" value={entry.unit_cost} onChange={handleEntryInput} onKeyDown={handleEntryKey} />
                <button type="button" className="sinv-btn" onClick={handleAddItem}>+ Add Item</button>
              </>
            )}
          </div>

          {linkedOrderItems.length === 0 && (
            <p className="sinv-hint">
              {newInvoice.order_id
                ? 'The linked order has no items, so add them as custom items.'
                : 'No order linked, so add the items as custom items. Link an order to pick from its items instead.'}
            </p>
          )}

          {newInvoice.items.length > 0 && (
            <ul className="sinv-items-list" style={{ listStyle: 'none', padding: 0 }}>
              {newInvoice.items.map((it, idx) => (
                <li key={idx} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', padding: '4px 0' }}>
                  <span>
                    <strong>{it.name}</strong> ({it.productid}) — {it.qty} × {money(it.unit_cost)} = {money(lineTotal(it))}
                  </span>
                  <button type="button" className="sinv-btn delete" onClick={() => handleRemoveItem(idx)} aria-label={`Remove ${it.name}`}>❌</button>
                </li>
              ))}
            </ul>
          )}

          <p className="sinv-total">
            Total qty: <strong>{unitsOf(newInvoice.items)}</strong> · Invoice total: <strong>{money(itemsTotal)}</strong>
          </p>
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
              <th>Qty</th>
              <th>Total</th>
              <th>Status</th>
              <th>File</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="10" className="sinv-empty">Loading...</td></tr>
            ) : filteredInvoices.length === 0 ? (
              <tr>
                <td colSpan="10" className="sinv-empty">
                  {invoices.length === 0 ? 'No supplier invoices yet.' : 'No supplier invoices match your search.'}
                </td>
              </tr>
            ) : (
              filteredInvoices.map((i) => (
                <tr key={i.id} onClick={() => setSelectedId(i.id)} className="clickable-row" title="Click to view / print this invoice">
                  <td><strong>{i.invoice_no}</strong></td>
                  <td>
                    {i.supplier_name}
                    <br />
                    <small className="sinv-sub">{i.supplier_id}</small>
                  </td>
                  <td>{i.order_id || '—'}</td>
                  <td>{i.invoice_date || '—'}</td>
                  <td>{i.due_date || '—'}</td>
                  <td>{unitsOf(i.items) || '—'}</td>
                  <td>{money(totalOf(i))}</td>
                  <td>
                    <span className={`sinv-badge ${String(i.status || 'unpaid').toLowerCase()}`}>{i.status}</span>
                    {isOverdue(i) && <span className="sinv-badge overdue sinv-inline">Overdue</span>}
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    {i.file_path ? (
                      <button type="button" className="sinv-btn" onClick={() => handleViewFile(i)} title={i.file_name}>📎 View</button>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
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

      {selectedRow && (
        <div className="modal-overlay" onClick={closePreview}>
          <div className="invoice-pdf-document" onClick={(e) => e.stopPropagation()}>
            <div className="pdf-header">
              <div>
                <h2>{selectedRow.supplier_name}</h2>
                <p>Supplier ID: {selectedRow.supplier_id}</p>
              </div>
              <div className="pdf-title-right">
                <h1>SUPPLIER INVOICE</h1>
                <p><strong>{selectedRow.invoice_no}</strong></p>
              </div>
            </div>

            <hr className="pdf-divider" />

            <div className="pdf-meta-section">
              <div>
                <h4>Billed From:</h4>
                <p><strong>{selectedRow.supplier_name}</strong></p>
                {previewSupplier?.supplier_email && <p>{previewSupplier.supplier_email}</p>}
                {previewSupplier?.phone && <p>{previewSupplier.phone}</p>}
                {previewSupplier?.address && <p>{previewSupplier.address}</p>}
                {previewSupplier?.payment_terms && <p>Terms: {previewSupplier.payment_terms}</p>}
              </div>
              <div className="pdf-dates">
                <p><strong>Invoice Date:</strong> {selectedRow.invoice_date || '—'}</p>
                <p><strong>Due Date:</strong> {selectedRow.due_date || '—'}</p>
                <p>
                  <strong>Payment Status:</strong>{' '}
                  <span className={`badge ${String(selectedRow.status || 'unpaid').toLowerCase()}`}>{selectedRow.status}</span>
                  {isOverdue(selectedRow) && <span className="badge overdue"> Overdue</span>}
                </p>
                {selectedRow.paid_date && <p><strong>Paid On:</strong> {selectedRow.paid_date}</p>}
                {selectedRow.order_id && <p><strong>Linked Order:</strong> {selectedRow.order_id}</p>}
              </div>
            </div>

            {previewItems.length > 0 && (
              <table className="pdf-line-items">
                <thead>
                  <tr>
                    <th>Product ID & Name</th>
                    <th>Qty</th>
                    <th>Unit Cost</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {previewItems.map((item, idx) => (
                    <tr key={idx}>
                      <td><strong>{item.name}</strong> <br /><small>ID: {item.productid}</small></td>
                      <td>{item.qty}</td>
                      <td>{money(item.unit_cost)}</td>
                      <td>{money(lineTotal(item))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {selectedRow.notes && <p><strong>Notes:</strong> {selectedRow.notes}</p>}
            {selectedRow.file_name && <p><small>Attached file: {selectedRow.file_name}</small></p>}

            <div className="pdf-total-section">
              <h3>{String(selectedRow.status).toLowerCase() === 'paid' ? 'Total Paid' : 'Total Due'}: {money(totalOf(selectedRow))}</h3>
            </div>

            <div className="pdf-actions">
              <button className="primary-btn print-btn" onClick={handlePrint}>🖨️ Print / Save as PDF</button>
              {selectedRow.file_path && (
                <button type="button" className="secondary-btn" onClick={() => handleViewFile(selectedRow)}>📎 View uploaded file</button>
              )}
              <button className="secondary-btn close-btn" onClick={closePreview}>Close Preview</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SupplierInvoices;