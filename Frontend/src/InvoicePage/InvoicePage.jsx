import React, { useState } from 'react';
import Invoices from '../invoices/invoices';
import SupplierInvoices from '../Supplierinvoices/Supplierinvoices';
import './InvoicePage.css';

// The Invoices tab now has two sections:
//   Client invoices   - what clients owe you (your existing Invoices.jsx)
//   Supplier invoices - what you owe suppliers (bills imported from your email)
function InvoicesPage({ invoices, setInvoices, clients }) {
  const [section, setSection] = useState('client');

  return (
    <div className="invp-wrap">
      <div className="invp-tabs" role="tablist" aria-label="Invoice sections">
        <button
          type="button"
          role="tab"
          aria-selected={section === 'client'}
          className={section === 'client' ? 'invp-tab active' : 'invp-tab'}
          onClick={() => setSection('client')}
        >
          📄 Client Invoices
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'supplier'}
          className={section === 'supplier' ? 'invp-tab active' : 'invp-tab'}
          onClick={() => setSection('supplier')}
        >
          📥 Supplier Invoices
        </button>
      </div>

      {section === 'client' ? (
        <Invoices invoices={invoices} setInvoices={setInvoices} clients={clients} />
      ) : (
        <SupplierInvoices />
      )}
    </div>
  );
}

export default InvoicesPage;