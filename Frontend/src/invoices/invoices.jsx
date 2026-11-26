import React, { useState } from 'react';
import { useInvoices } from './useInvoices.js';
import { useClients } from '../clients/useClients.js';
import { useAppSettings, formatMoney } from '../settings/settingsContext';
import './invoices.css';

const blankInvoice = () => ({
  invoiceId: '', clientName: '', clientId: '', companyName: '', companyId: '',
  invoiceDate: new Date().toISOString().slice(0, 10), dueDate: '',
  items: [], status: 'pending', receiveStatus: 'pending'
});

function Invoices() {
  const { invoices, loading, error, saveInvoice, deleteInvoice } = useInvoices();
  const { clients } = useClients();
  const { settings } = useAppSettings();
  const [form, setForm] = useState(blankInvoice());
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const change = (e) => setForm((current) => ({ ...current, [e.target.name]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    if (!form.invoiceId.trim()) return;
    setSaving(true);
    const saved = await saveInvoice({
      invoice_id: form.invoiceId,
      client_name: form.clientName,
      client_id: form.clientId,
      company_name: form.companyName,
      company_id: form.companyId,
      invoice_date: form.invoiceDate,
      due_date: form.dueDate,
      items: form.items,
      status: form.status,
      receive_status: form.receiveStatus
    }, editingId);
    setSaving(false);
    if (saved) { setEditingId(null); setForm(blankInvoice()); }
  };
  const edit = (row) => {
    setEditingId(row.id);
    setForm({
      invoiceId: row.invoice_id || '', clientName: row.client_name || '', clientId: row.client_id || '',
      companyName: row.company_name || '', companyId: row.company_id || '',
      invoiceDate: row.invoice_date || '', dueDate: row.due_date || '',
      items: row.items || [], status: row.status || 'pending', receiveStatus: row.receive_status || 'pending'
    });
  };
  const remove = async (row) => {
    if (window.confirm(`Delete invoice "${row.invoice_id}"?`)) await deleteInvoice(row.id);
  };
  const visible = invoices.filter((row) =>
    [row.invoice_id, row.client_name, row.company_name, row.status]
      .some((value) => String(value || '').toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="frame">
      <h2>Client Invoices</h2>
      {error && <p className="error-text">{error}</p>}
      <form className="invoice-insert-form" onSubmit={submit}>
        <div className="form-grid">
          <input name="invoiceId" value={form.invoiceId} onChange={change} placeholder="Invoice ID" required />
          <input name="clientName" list="clientNames" value={form.clientName} onChange={change} placeholder="Client Name" />
          <datalist id="clientNames">{clients.map((client) => <option key={client.dbId} value={client.name} />)}</datalist>
          <input name="companyName" value={form.companyName} onChange={change} placeholder="Company" />
          <input name="invoiceDate" type="date" value={form.invoiceDate} onChange={change} />
          <input name="dueDate" type="date" value={form.dueDate} onChange={change} />
          <select name="status" value={form.status} onChange={change}><option value="pending">Pending</option><option value="paid">Paid</option></select>
        </div>
        <button className="primary-btn" type="submit" disabled={saving}>{saving ? 'Saving...' : editingId ? 'Update Invoice' : 'Add Invoice'}</button>
      </form>
      <input className="table-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search invoices" />
      <div className="table-container">
        <table className="data-table">
          <thead><tr><th>Invoice</th><th>Client</th><th>Company</th><th>Status</th><th>Total</th><th>Actions</th></tr></thead>
          <tbody>
            {loading ? <tr><td className="empty-table" colSpan="6">Loading...</td></tr> :
              visible.map((row) => (
                <tr key={row.id}>
                  <td>{row.invoice_id}</td><td>{row.client_name}</td><td>{row.company_name}</td><td>{row.status}</td>
                  <td>{formatMoney(settings.currency, row.total)}</td>
                  <td><button className="action-btn" type="button" onClick={() => edit(row)}>Edit</button><button className="action-btn delete" type="button" onClick={() => remove(row)}>Delete</button></td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Invoices;
