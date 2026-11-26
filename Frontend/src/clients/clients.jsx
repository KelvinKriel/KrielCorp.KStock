import React, { useState } from 'react';
import { useClients } from './useClients.js';
import { useAppSettings } from '../settings/settingsContext';
import './clients.css';

const emptyClient = {
  name: '',
  clientId: '',
  company: '',
  companyId: '',
  phone: '',
  email: '',
  status: 'Active',
  budget: '',
  contract: '',
  order: ''
};

function Clients() {
  const { clients, loading, error, addClient, updateClient, deleteClient } = useClients();
  const { settings } = useAppSettings();
  const [newClient, setNewClient] = useState(emptyClient);
  const [editingIndex, setEditingIndex] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const formatPhoneNumber = (value) => {
    const digits = value.replace(/\D/g, '');
    if (!digits) return '';
    const remaining = digits.startsWith('27') ? digits.slice(2) : digits;
    let formatted = '+27';
    if (remaining.length > 0) formatted += ' ' + remaining.slice(0, 2);
    if (remaining.length > 2) formatted += ' ' + remaining.slice(2, 5);
    if (remaining.length > 5) formatted += ' ' + remaining.slice(5, 9);
    return formatted;
  };

  const formatCurrency = (value) => {
    const cleanNum = value.replace(/[^\d]/g, '');
    if (!cleanNum) return '';
    return `${settings.currency || 'R'} ${Number(cleanNum).toLocaleString()}`;
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewClient((current) => ({
      ...current,
      [name]: name === 'phone'
        ? formatPhoneNumber(value)
        : name === 'budget'
          ? formatCurrency(value)
          : value
    }));
  };

  const handleClientSubmit = async (e) => {
    e.preventDefault();
    if (!newClient.name.trim()) return;
    setSaving(true);
    const ok = editingIndex !== null
      ? await updateClient(clients[editingIndex].dbId, newClient)
      : await addClient(newClient);
    setSaving(false);
    if (ok) {
      setEditingIndex(null);
      setNewClient(emptyClient);
    }
  };

  const handleEditClick = (index) => {
    setNewClient({ ...clients[index] });
    setEditingIndex(index);
  };

  const handleDeleteClick = async (index) => {
    const target = clients[index];
    if (!window.confirm(`Delete client "${target.name}"?`)) return;
    const ok = await deleteClient(target.dbId);
    if (ok && editingIndex === index) {
      setEditingIndex(null);
      setNewClient(emptyClient);
    }
  };

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredClients = clients.filter((client) =>
    [client.name, client.clientId, client.company, client.email, client.phone]
      .some((value) => String(value || '').toLowerCase().includes(normalizedSearch))
  );

  return (
    <div className="frame">
      <h2>Clients</h2>
      <p className="subtitle">Edit and add clients here</p>
      <form className="client-insert-form" onSubmit={handleClientSubmit}>
        <div className="form-grid">
          <input name="name" value={newClient.name} onChange={handleInputChange} placeholder="Client Name" required />
          <input name="clientId" value={newClient.clientId} onChange={handleInputChange} placeholder="Client ID" />
          <input name="company" value={newClient.company} onChange={handleInputChange} placeholder="Client Company" />
          <input name="companyId" value={newClient.companyId} onChange={handleInputChange} placeholder="Client Company ID" />
          <input name="phone" value={newClient.phone} onChange={handleInputChange} placeholder="Client Phone Number" />
          <input name="email" type="email" value={newClient.email} onChange={handleInputChange} placeholder="Client Email" />
          <input name="budget" value={newClient.budget} onChange={handleInputChange} placeholder="Client Budget" />
          <input name="contract" value={newClient.contract} onChange={handleInputChange} placeholder="Client Contract" />
          <input name="order" value={newClient.order} onChange={handleInputChange} placeholder="Order Number" />
          <select name="status" value={newClient.status} onChange={handleInputChange}>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
        <div className="form-action-buttons">
          <button className="primary-btn" type="submit" disabled={saving}>
            {saving ? 'Saving...' : editingIndex !== null ? 'Update Client' : 'Add Client'}
          </button>
          {editingIndex !== null && (
            <button className="cancel-btn" type="button" onClick={() => { setEditingIndex(null); setNewClient(emptyClient); }}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {error && <p className="error-text">{error}</p>}
      <input
        className="table-search"
        type="search"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="Search clients"
      />
      <div className="table-container wide-table">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th><th>Client ID</th><th>Company</th><th>Phone</th><th>Email</th><th>Status</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td className="empty-table" colSpan="7">Loading clients...</td></tr>
            ) : filteredClients.length === 0 ? (
              <tr><td className="empty-table" colSpan="7">No clients found</td></tr>
            ) : filteredClients.map((client) => {
              const index = clients.indexOf(client);
              return (
                <tr key={client.dbId || index}>
                  <td>{client.name}</td>
                  <td>{client.clientId}</td>
                  <td>{client.company}</td>
                  <td>{client.phone}</td>
                  <td>{client.email}</td>
                  <td><span className={`badge ${String(client.status).toLowerCase()}`}>{client.status}</span></td>
                  <td>
                    <button className="action-btn" type="button" onClick={() => handleEditClick(index)}>Edit</button>
                    <button className="action-btn delete" type="button" onClick={() => handleDeleteClick(index)}>Delete</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Clients;
