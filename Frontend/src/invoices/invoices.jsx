import React, { useState, useEffect, useRef } from 'react';
import { useInvoices } from './useInvoices.js';
import { useClients } from '../clients/useClients.js';
import { formatMoney, useAppSettings } from '../settings/settingsContext';
import './invoices.css';
import './clientPicker.css';

const emptyInvoice = {
  invoiceId: '',
  companyName: '',
  company_id: '',
  clientName: '',
  clientId: '',
  invoiceDate: '',
  dueDate: '',
  items: [],
  status: 'pending',
  receiveStatus: 'pending'
};

const normalizeCompanyName = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

const findCompanyId = (companyName, invoices, clients = []) => {
  const normalizedName = normalizeCompanyName(companyName);
  if (!normalizedName) return '';

  const client = clients.find((c) => normalizeCompanyName(c.company) === normalizedName && String(c.company_id ?? '').trim());
  if (client) return String(client.company_id).trim();

  const invoice = invoices.find((item) =>
    normalizeCompanyName(item.company_name) === normalizedName && String(item.company_id ?? '').trim()
  );
  return invoice?.company_id == null ? '' : String(invoice.company_id).trim();
};
const parseQty = (value) => {
  const n = parseFloat(String(value).replace(',', '.'));
  return n > 0 ? Math.round(n * 1000) / 1000 : 1; // round to 3 decimal places, minimum 1
}
const getItemQuantity = (item) => parseQty(item.item_qty);
const lineAmount = (item) => Math.round(Number(item.price || 0) * getItemQuantity(item) * 100) / 100;

function Invoices() {
  const { invoices, stockList, error, saveInvoice, deleteInvoice } = useInvoices({ withStock: true });
  const { clients } = useClients();
  const { settings } = useAppSettings();

  // state
  const [newInvoice, setNewInvoice] = useState(emptyInvoice);
  const [customInputs, setCustomInputs] = useState({ id: '', name: '', price: '', details: '' });
  const [selectedStockItem, setSelectedStockItem] = useState('');
  const [currentItemQty, setCurrentItemQty] = useState('1');
  const [currentOptionalDetails, setCurrentOptionalDetails] = useState('');
  const [showStockWarning, setShowStockWarning] = useState(false);
  const [unmatchedProductQuery, setUnmatchedProductQuery] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingInvoiceId, setEditingInvoiceId] = useState(null);
  const [notice, setNotice] = useState('');
  const [clientPickerOpen, setClientPickerOpen] = useState(false);
  const [clientSearch, setClientSearch] = useState('');
  const pickerRef = useRef(null);

  // close the client drop-down when clicking anywhere outside it
  useEffect(() => {
    if (!clientPickerOpen) return;
    const onClickOutside = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) setClientPickerOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [clientPickerOpen]);

  const formatCurrency = (amount) => formatMoney(settings.currency, amount);

  // handlers
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNotice('');

    if (name === 'companyName') {
      setNewInvoice((current) => {
        const found = findCompanyId(value, invoices, clients);
        const previousAutoId = findCompanyId(current.companyName, invoices, clients);
        const companyId = found || (current.companyId === previousAutoId ? '' : current.companyId);
        return { ...current, companyName: value, companyId };
      });
      return;
    }
    setNewInvoice((current) => ({ ...current, [name]: value }));
  };

  const companyOptions = [...new Set([
    ...clients.map((client) => client.company),
    ...invoices.map((invoice) => invoice.company_name)
  ].filter(Boolean))];

  // clients shown in the drop-down, narrowed by the small search box
  const clientKey = clientSearch.trim().toLowerCase();
  const clientMatches = clients.filter((client) =>
    [client.name, client.clientId, client.company].some((v) => String(v ?? '').toLowerCase().includes(clientKey))
  );

  // picking a client fills in the client and company boxes
  const handleSelectClient = (client) => {
    const companyName = client.company || '';
    const companyId = client.companyId || findCompanyId(companyName, invoices, clients);
    setNewInvoice((current) => ({
      ...current,
      clientName: client.name,
      clientId: client.clientId,
      companyName,
      companyId
    }));
    setClientPickerOpen(false);
    setClientSearch('');
    setNotice('');
  };

  const getNumericTotal = (itemsArray) =>
    Math.round(itemsArray.reduce((sum, item) => sum + lineAmount(item), 0) * 100) / 100;

  const calculateTotal = (itemsArray) => formatCurrency(getNumericTotal(itemsArray));

  const resetItemEntry = () => {
    setSelectedStockItem('');
    setCurrentItemQty('1');
    setCurrentOptionalDetails('');
  };

  const handleAddItemClick = (e) => {
    e.preventDefault();
    if (!selectedStockItem) return;
    if (selectedStockItem === 'custom') {
      setUnmatchedProductQuery('Custom / out-of-stock item');
      setShowStockWarning(true);
      return;
    }

    const matchedStock = stockList[Number(selectedStockItem)];
    if (!matchedStock) return;

    const newItem = {
      productId: matchedStock.productId,
      productName: matchedStock.productName,
      price: matchedStock.price,
      item_qty: parseQty(currentItemQty),
      details: currentOptionalDetails || 'Standard stock item'
    };
    setNewInvoice((current) => ({ ...current, items: [...current.items, newItem] }));
    resetItemEntry();
  };

  const handleStockWarningCancel = () => {
    setShowStockWarning(false);
    setUnmatchedProductQuery('');
    resetItemEntry();
  };

  const handleStockWarningContinue = () => {
    if (!customInputs.id || !customInputs.name || !customInputs.price) {
      alert('Please provide the necessary product information.');
      return;
    }

    const newItem = {
      productId: customInputs.id,
      productName: customInputs.name,
      price: parseFloat(customInputs.price) || 0.0,
      item_qty: parseQty(currentItemQty),
      details: customInputs.details || currentOptionalDetails || 'Custom / Out-of-stock item'
    };

    setNewInvoice((current) => ({ ...current, items: [...current.items, newItem] }));
    setCustomInputs({ id: '', name: '', price: '', details: '' });
    setShowStockWarning(false);
    setUnmatchedProductQuery('');
    resetItemEntry();
  };

  const handleRemoveItem = (index) => {
    setNewInvoice((current) => ({ ...current, items: current.items.filter((_, i) => i !== index) }));
  };

  const handleAddInvoice = async (e) => {
    e.preventDefault();
    setNotice('');
    if (!newInvoice.clientName || !newInvoice.invoiceId || newInvoice.items.length === 0) {
      alert('Please fill in required fields and add at least one product item.');
      return;
    }

    const invoiceData = {
      invoice_id: newInvoice.invoiceId,
      company_name: newInvoice.companyName,
      company_id: newInvoice.companyId,
      client_name: newInvoice.clientName,
      client_id: newInvoice.clientId,
      invoice_date: newInvoice.invoiceDate,
      due_date: newInvoice.dueDate,
      total_amount: calculateTotal(newInvoice.items),
      total: getNumericTotal(newInvoice.items),
      status: newInvoice.status,
      receive_status: newInvoice.receiveStatus,
      items: newInvoice.items
    };

    setSaving(true);
    const saved = await saveInvoice(invoiceData, editingInvoiceId);
    setSaving(false);
    if (!saved) return;

    setSelectedInvoice((current) => (current?.id === editingInvoiceId ? saved : current));
    setNotice(editingInvoiceId ? 'Invoice updated successfully!' : 'Invoice generated and saved successfully!');
    setEditingInvoiceId(null);
    setNewInvoice(emptyInvoice);
  };

  const handleEditInvoice = (invoice) => {
    if (!invoice.id) {
      alert('This invoice cannot be edited because it has no database ID.');
      return;
    }

    setNotice('');
    setNewInvoice({
      invoiceId: invoice.invoice_id || '',
      companyName: invoice.company_name || '',
      companyId: invoice.company_id || '',
      clientName: invoice.client_name || '',
      clientId: invoice.client_id || '',
      invoiceDate: invoice.invoice_date || '',
      dueDate: invoice.due_date || '',
      items: Array.isArray(invoice.items) ? invoice.items : [],
      status: (invoice.status || 'pending').toLowerCase(),
      receiveStatus: (invoice.receive_status || 'pending').toLowerCase()
    });
    setEditingInvoiceId(invoice.id);
    setSelectedInvoice(null);
    resetItemEntry();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteInvoice = async (invoice) => {
    if (!window.confirm(`Delete invoice "${invoice.invoice_id}"?`)) return;
    if (!invoice.id) {
      alert('This invoice cannot be deleted because it has no database ID.');
      return;
    }

    setNotice('');
    const ok = await deleteInvoice(invoice.id);
    if (!ok) return;

    setSelectedInvoice((current) => (current?.id === invoice.id ? null : current));
    if (editingInvoiceId === invoice.id) {
      setEditingInvoiceId(null);
      setNewInvoice(emptyInvoice);
    }
  };

  const handleCancelEdit = () => {
    setEditingInvoiceId(null);
    setNewInvoice(emptyInvoice);
    resetItemEntry();
  };

  // derived
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredInvoices = invoices.filter((invoice) =>
    [
      invoice.invoice_id,
      invoice.company_name,
      invoice.company_id,
      invoice.client_name,
      invoice.client_id,
      invoice.invoice_date,
      invoice.due_date,
      invoice.status,
      invoice.receive_status
    ].some((value) => String(value ?? '').toLowerCase().includes(normalizedSearch))
  );

  const handleRowClick = (invoice) => setSelectedInvoice(invoice);
  const closeModal = () => setSelectedInvoice(null);
  const handlePrintPdf = () => window.print();

  return (
    <div className="frame">
      <h2>Invoices Management</h2>
      <p className="subtitle">Create and track billing, payments, company details, and stock-linked line items.</p>

      {error && <p role="alert" className="form-error">{error}</p>}
      {notice && <p className="form-notice">{notice}</p>}

      <form className="invoice-insert-form" onSubmit={handleAddInvoice}>
        <h3>{editingInvoiceId ? '✏️ Edit Invoice' : '➕ Create New Invoice'}</h3>

        <div className="form-grid-expanded">
          <input type="text" name="invoiceId" placeholder="Invoice ID" value={newInvoice.invoiceId} onChange={handleInputChange} required />
          <input type="text" name="companyName" list="invoice-companies" placeholder="Company Name" value={newInvoice.companyName} onChange={handleInputChange} required />
          <datalist id="invoice-companies">
            {companyOptions.map((company) => <option key={company} value={company} />)}
          </datalist>
          <input type="text" name="companyId" placeholder="Company ID" value={newInvoice.companyId} onChange={handleInputChange} required />
          <div
            className="cp-wrap"
            ref={pickerRef}
            onKeyDown={(e) => { if (e.key === 'Escape') setClientPickerOpen(false); }}
          >
            <button
              type="button"
              className={newInvoice.clientName ? 'cp-toggle has-value' : 'cp-toggle'}
              onClick={() => setClientPickerOpen((open) => !open)}
              aria-haspopup="listbox"
              aria-expanded={clientPickerOpen}
            >
              <span>
                {newInvoice.clientName
                  ? `${newInvoice.clientName}${newInvoice.clientId ? ` (${newInvoice.clientId})` : ''}`
                  : 'Select a client...'}
              </span>
              <span className="cp-caret">▾</span>
            </button>

            {clientPickerOpen && (
              <div className="cp-panel">
                <input
                  type="search"
                  className="cp-search"
                  aria-label="Search clients"
                  placeholder="Search clients..."
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  autoFocus
                />
                <ul className="cp-list" role="listbox">
                  {clientMatches.length === 0 ? (
                    <li className="cp-empty">
                      {clients.length === 0 ? 'No clients yet. Add one in the Clients tab.' : 'No clients match your search.'}
                    </li>
                  ) : (
                    clientMatches.map((client) => (
                      <li key={client.dbId || client.clientId}>
                        <button type="button" className="cp-option" onClick={() => handleSelectClient(client)}>
                          <strong>{client.name}</strong>
                          <small>
                            ID: {client.clientId}
                            {client.company ? ` · ${client.company}` : ''}
                          </small>
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            )}
          </div>
          <input
            type={newInvoice.invoiceDate ? 'date' : 'text'}
            name="invoiceDate"
            value={newInvoice.invoiceDate}
            placeholder="Invoice Date"
            onFocus={(e) => (e.target.type = 'date')}
            onBlur={(e) => { if (!e.target.value) e.target.type = 'text'; }}
            onChange={handleInputChange}
            required
          />
          <select name="status" value={newInvoice.status} onChange={handleInputChange} required>
            <option value="unpaid">Unpaid</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
          </select>
          <select name="receiveStatus" value={newInvoice.receiveStatus} onChange={handleInputChange} required>
            <option value="pending">Receive: Pending</option>
            <option value="on-way">On-way</option>
            <option value="received">Received</option>
            <option value="returned">Returned</option>
          </select>
          <input
            type={newInvoice.dueDate ? 'date' : 'text'}
            name="dueDate"
            value={newInvoice.dueDate}
            placeholder="Due Date"
            onFocus={(e) => (e.target.type = 'date')}
            onBlur={(e) => { if (!e.target.value) e.target.type = 'text'; }}
            onChange={handleInputChange}
            required
          />
        </div>

        <div className="item-insertion-section">
          <h4>Add Invoice Items (Linked to Stock)</h4>
          <div className="item-input-row">
            <select value={selectedStockItem} onChange={(e) => setSelectedStockItem(e.target.value)}>
              <option value="">Select a stock item...</option>
              {stockList.map((item, index) => (
                <option key={`${item.productId}-${index}`} value={index}>
                  {item.productName} ({item.productId})
                </option>
              ))}
              <option value="custom">Custom / out-of-stock item...</option>
            </select>
            <input
              type="number"
              min="0.001"
              step="any"
              aria-label="Item quantity"
              placeholder="Qty"
              value={currentItemQty}
              onChange={(e) => setCurrentItemQty(e.target.value)}
              required
            />
            <input
              type="text"
              placeholder="Optional Product Details / Notes"
              value={currentOptionalDetails}
              onChange={(e) => setCurrentOptionalDetails(e.target.value)}
            />
            <button type="button" className="secondary-btn" onClick={handleAddItemClick}>
              + Add Item
            </button>
          </div>

          {newInvoice.items.length > 0 && (
            <ul className="added-items-list">
              {newInvoice.items.map((it, idx) => (
                <li key={idx}>
                  <span>
                    <strong>{it.productName}</strong> ({it.productId}) — Qty: {getItemQuantity(it)}
                    {' × '}{formatCurrency(it.price)} = {formatCurrency(lineAmount(it))}
                    {' | '}<em>{it.details}</em>
                  </span>
                  <button type="button" className="remove-item-btn" onClick={() => handleRemoveItem(idx)}>❌</button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <button type="submit" className="primary-btn add-row-btn" disabled={saving}>
          {saving ? 'Saving...' : editingInvoiceId ? 'Save Changes' : '+ Generate Full Invoice'}
        </button>
        {editingInvoiceId && (
          <button type="button" className="secondary-btn invoice-cancel-edit" onClick={handleCancelEdit} disabled={saving}>
            Cancel Edit
          </button>
        )}
      </form>

      <input
        className="table-search"
        type="search"
        aria-label="Search invoices"
        placeholder="Search invoices by invoice ID, client, company, status..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />
      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Invoice Record</th>
              <th>Client (Name & ID)</th>
              <th>Invoice Date</th>
              <th>Due Date</th>
              <th>Payment Status</th>
              <th>Receive Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredInvoices.length === 0 ? (
              <tr>
                <td colSpan="7" className="empty-table">
                  {invoices.length === 0 ? 'No invoices generated.' : 'No invoices match your search.'}
                </td>
              </tr>
            ) : (
              filteredInvoices.map((inv, index) => (
                <tr key={inv.id || index} onClick={() => handleRowClick(inv)} className="clickable-row" title="Click to view invoice PDF">
                  <td><strong>{inv.invoice_id}</strong></td>
                  <td>
                    {inv.client_name} <br />
                    <small className="sub-text">ID: {inv.client_id}</small>
                  </td>
                  <td>{inv.invoice_date}</td>
                  <td>{inv.due_date}</td>
                  <td>
                    <span className={`badge ${(inv.status || 'pending').toLowerCase()}`}>{inv.status}</span>
                  </td>
                  <td>
                    <span className={`badge ${(inv.receive_status || 'pending').toLowerCase()}`}>
                      {(inv.receive_status || 'pending').replace('-', ' ')}
                    </span>
                  </td>
                  <td className="invoice-actions-cell" onClick={(e) => e.stopPropagation()}>
                    <button type="button" className="action-btn" onClick={() => handleEditInvoice(inv)}>Edit</button>
                    <button type="button" className="action-btn delete" onClick={() => handleDeleteInvoice(inv)}>Delete</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showStockWarning && (
        <div className="modal-overlay">
          <div className="warning-modal">
            <h3>⚠️ Stock Warning</h3>
            <p>Product <strong>"{unmatchedProductQuery}"</strong> is not found in the stock list.</p>
            <p>Please enter the custom stock details below to proceed:</p>

            <div className="custom-stock-inputs">
              <input type="text" placeholder="Enter Product ID" value={customInputs.id} onChange={(e) => setCustomInputs({ ...customInputs, id: e.target.value })} required />
              <input type="text" placeholder="Enter Product Name" value={customInputs.name} onChange={(e) => setCustomInputs({ ...customInputs, name: e.target.value })} required />
              <input type="text" placeholder="Enter Product Price" value={customInputs.price} onChange={(e) => setCustomInputs({ ...customInputs, price: e.target.value })} required />
              <input type="number" min="0.001" step="any" placeholder="Item Quantity" value={currentItemQty} onChange={(e) => setCurrentItemQty(e.target.value)} required />
              <input type="text" placeholder="Enter Product Details" value={customInputs.details} onChange={(e) => setCustomInputs({ ...customInputs, details: e.target.value })} />
            </div>

            <div className="warning-modal-actions">
              <button className="secondary-btn" onClick={handleStockWarningCancel}>Cancel</button>
              <button className="primary-btn" onClick={handleStockWarningContinue}>Continue</button>
            </div>
          </div>
        </div>
      )}

      {selectedInvoice && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="invoice-pdf-document" onClick={(e) => e.stopPropagation()}>
            <div className="pdf-header">
              <div>
                <h2>{selectedInvoice.company_name}</h2>
                <p>Company ID: {selectedInvoice.company_id}</p>
              </div>
              <div className="pdf-title-right">
                <h1>INVOICE</h1>
                <p><strong>{selectedInvoice.invoice_id}</strong></p>
              </div>
            </div>

            <hr className="pdf-divider" />

            <div className="pdf-meta-section">
              <div>
                <h4>Billed To:</h4>
                <p><strong>{selectedInvoice.client_name}</strong></p>
                <p>Client ID: {selectedInvoice.client_id}</p>
              </div>
              <div className="pdf-dates">
                <p><strong>Invoice Date:</strong> {selectedInvoice.invoice_date}</p>
                <p><strong>Due Date:</strong> {selectedInvoice.due_date}</p>
                <p>
                  <strong>Payment Status:</strong>{' '}
                  <span className={`badge ${(selectedInvoice.status || 'pending').toLowerCase()}`}>
                    {selectedInvoice.status || 'pending'}
                  </span>
                </p>
                <p>
                  <strong>Receive Status:</strong>{' '}
                  <span className={`badge ${(selectedInvoice.receive_status || 'pending').toLowerCase()}`}>
                    {(selectedInvoice.receive_status || 'pending').replace('-', ' ')}
                  </span>
                </p>
              </div>
            </div>

            <table className="pdf-line-items">
              <thead>
                <tr>
                  <th>Product ID & Name</th>
                  <th>Details / Notes</th>
                  <th>Qty</th>
                  <th>Unit Price</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {(selectedInvoice.items || []).map((item, i) => (
                  <tr key={i}>
                    <td><strong>{item.productName}</strong> <br /><small>ID: {item.productId}</small></td>
                    <td>{item.details}</td>
                    <td>{getItemQuantity(item)}</td>
                    <td>{formatCurrency(item.price)}</td>
                    <td>{formatCurrency(lineAmount(item))}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="pdf-total-section">
              <h3>Total Due: {formatCurrency(getNumericTotal(selectedInvoice.items || []))}</h3>
            </div>

            <div className="pdf-actions">
              <button className="primary-btn print-btn" onClick={handlePrintPdf}>🖨️ Print / Save as PDF</button>
              <button className="secondary-btn close-btn" onClick={closeModal}>Close Preview</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Invoices;