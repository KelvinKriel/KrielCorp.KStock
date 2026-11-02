import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient'; // Adjust path if needed
import './Invoices.css';

const emptyInvoice = {
  invoiceId: '',
  companyName: '',
  companyId: '',
  clientName: '',
  clientId: '',
  invoiceDate: '',
  dueDate: '',
  items: [],
  status: 'Pending'
};

// Invoices are loaded once by KStock.jsx (so the dashboard sees them too) and passed in as props
function Invoices({ invoices, setInvoices }) {
  const [stockList, setStockList] = useState([]);
  const [newInvoice, setNewInvoice] = useState(emptyInvoice);
  const [customInputs, setCustomInputs] = useState({ id: '', name: '', price: '', details: '' });
  const [currentItemInput, setCurrentItemInput] = useState('');
  const [currentOptionalDetails, setCurrentOptionalDetails] = useState('');
  const [showStockWarning, setShowStockWarning] = useState(false);
  const [unmatchedProductQuery, setUnmatchedProductQuery] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadStock = async () => {
      const { data, error } = await supabase.from('stock').select('productid, name, sellprice');
      if (error) {
        console.error('Error loading stock list:', error.message);
        return;
      }
      setStockList(
        (data || []).map((item) => ({
          productId: item.productid || '',
          productName: item.name || '',
          price: parseFloat(item.sellprice ? item.sellprice.replace(/[^\d.]/g, '') : 0) || 0
        }))
      );
    };
    loadStock();
  }, []);

  const formatCurrency = (amount) =>
    'R ' + Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewInvoice({ ...newInvoice, [name]: value });
  };

  const calculateTotal = (itemsArray) => {
    const total = itemsArray.reduce((sum, item) => sum + Number(item.price || 0), 0);
    return formatCurrency(total);
  };

  const handleAddItemClick = (e) => {
    e.preventDefault();
    if (!currentItemInput.trim()) return;

    const query = currentItemInput.trim().toLowerCase();
    const matchedStock = stockList.find(
      (item) => item.productName.toLowerCase() === query || item.productId.toLowerCase() === query
    );

    if (matchedStock) {
      const newItem = {
        productId: matchedStock.productId,
        productName: matchedStock.productName,
        price: matchedStock.price,
        details: currentOptionalDetails || 'Standard stock item'
      };
      setNewInvoice({ ...newInvoice, items: [...newInvoice.items, newItem] });
      setCurrentItemInput('');
      setCurrentOptionalDetails('');
    } else {
      setUnmatchedProductQuery(currentItemInput);
      setShowStockWarning(true);
    }
  };

  const handleStockWarningCancel = () => {
    setShowStockWarning(false);
    setUnmatchedProductQuery('');
    setCurrentItemInput('');
    setCurrentOptionalDetails('');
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
      details: customInputs.details || currentOptionalDetails || 'Custom / Out-of-stock item'
    };

    setNewInvoice({ ...newInvoice, items: [...newInvoice.items, newItem] });
    setCustomInputs({ id: '', name: '', price: '', details: '' });
    setShowStockWarning(false);
    setUnmatchedProductQuery('');
    setCurrentItemInput('');
    setCurrentOptionalDetails('');
  };

  const handleRemoveItem = (index) => {
    setNewInvoice({ ...newInvoice, items: newInvoice.items.filter((_, i) => i !== index) });
  };

  const handleAddInvoice = async (e) => {
    e.preventDefault();
    if (!newInvoice.clientName || !newInvoice.invoiceId || newInvoice.items.length === 0) {
      alert('Please fill in required fields and add at least one product item.');
      return;
    }

    setSaving(true);
    try {
      const { data, error } = await supabase
        .from('invoices')
        .insert([
          {
            invoice_id: newInvoice.invoiceId,
            company_name: newInvoice.companyName,
            company_id: newInvoice.companyId,
            client_name: newInvoice.clientName,
            client_id: newInvoice.clientId,
            invoice_date: newInvoice.invoiceDate,
            due_date: newInvoice.dueDate,
            total_amount: calculateTotal(newInvoice.items),
            total: newInvoice.items.reduce((sum, item) => sum + Number(item.price || 0), 0),
            status: newInvoice.status || 'Pending',
            items: newInvoice.items
          }
        ])
        .select()
        .single();
      if (error) throw error;

      setInvoices([...invoices, data]);
      setNewInvoice(emptyInvoice);
      alert('Invoice generated and saved successfully!');
    } catch (error) {
      console.error('Error saving invoice:', error);
      alert('Failed to save invoice: ' + error.message);
    } finally {
      setSaving(false);
      console.log(error);

    }
  };

  const handleRowClick = (invoice) => setSelectedInvoice(invoice);
  const closeModal = () => setSelectedInvoice(null);
  const handlePrintPdf = () => window.print();

  return (
    <div className="frame">
      <h2>Invoices Management</h2>
      <p className="subtitle">Create and track billing, payments, company details, and stock-linked line items.</p>

      <form className="invoice-insert-form" onSubmit={handleAddInvoice}>
        <h3>➕ Create New Invoice</h3>

        <div className="form-grid-expanded">
          <input type="text" name="invoiceId" placeholder="Invoice ID" value={newInvoice.invoiceId} onChange={handleInputChange} required />
          <input type="text" name="companyName" placeholder="Company Name" value={newInvoice.companyName} onChange={handleInputChange} required />
          <input type="text" name="companyId" placeholder="Company ID" value={newInvoice.companyId} onChange={handleInputChange} required />
          <input type="text" name="clientName" placeholder="Client Name" value={newInvoice.clientName} onChange={handleInputChange} required />
          <input type="text" name="clientId" placeholder="Client ID" value={newInvoice.clientId} onChange={handleInputChange} required />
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
            <input
              type="text"
              placeholder="Type Product Name or Product ID..."
              value={currentItemInput}
              onChange={(e) => setCurrentItemInput(e.target.value)}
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
                  <span><strong>{it.productName}</strong> ({it.productId}) - {formatCurrency(it.price)} | <em>{it.details}</em></span>
                  <button type="button" className="remove-item-btn" onClick={() => handleRemoveItem(idx)}>❌</button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <button type="submit" className="primary-btn add-row-btn" disabled={saving}>
          {saving ? 'Saving...' : '+ Generate Full Invoice'}
        </button>
      </form>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Invoice Record</th>
              <th>Client (Name & ID)</th>
              <th>Invoice Date</th>
              <th>Due Date</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {invoices.length === 0 ? (
              <tr>
                <td colSpan="5" className="empty-table">No invoices generated.</td>
              </tr>
            ) : (
              invoices.map((inv, index) => (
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
                <p><strong>Status:</strong> <span className={`badge ${(selectedInvoice.status || '').toLowerCase()}`}>{selectedInvoice.status}</span></p>
              </div>
            </div>

            <table className="pdf-line-items">
              <thead>
                <tr>
                  <th>Product ID & Name</th>
                  <th>Details / Notes</th>
                  <th>Price</th>
                </tr>
              </thead>
              <tbody>
                {(selectedInvoice.items || []).map((item, i) => (
                  <tr key={i}>
                    <td><strong>{item.productName}</strong> <br /><small>ID: {item.productId}</small></td>
                    <td>{item.details}</td>
                    <td>{formatCurrency(item.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="pdf-total-section">
              <h3>Total Due: {selectedInvoice.total_amount}</h3>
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
