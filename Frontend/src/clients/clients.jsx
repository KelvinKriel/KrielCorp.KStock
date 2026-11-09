import React, { useState } from 'react';
import { supabase } from '../../supabaseClient';
import { clientFromDb, clientToDb } from '../dbMappers';
import { formatMoney, useAppSettings } from '../settings/settingsContext';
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

// Clients are loaded once by KStock.jsx and passed in as props
function Clients({ clients, setClients, setActiveTab, setDraftRecipient }) {
  const { settings } = useAppSettings();
  const [newClient, setNewClient] = useState(emptyClient);
  const [editingIndex, setEditingIndex] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const formatPhoneNumber = (value) => {
    const digits = value.replace(/\D/g, '');
    if (digits.length === 0) return '';

    let formatted = '+27';
    const remaining = digits.startsWith('27') ? digits.slice(2) : digits;

    if (remaining.length > 0) formatted += ' ' + remaining.slice(0, 2);
    if (remaining.length > 2) formatted += ' ' + remaining.slice(2, 5);
    if (remaining.length > 5) formatted += ' ' + remaining.slice(5, 9);
    return formatted;
  };

  const formatCurrency = (value) => {
    const cleanNum = value.replace(/[^\d]/g, '');
    if (!cleanNum) return `${settings.currency || 'R'} `;
    return `${settings.currency || 'R'} ${Number(cleanNum).toLocaleString()}`;
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name === 'phone') {
      setNewClient({ ...newClient, phone: formatPhoneNumber(value) });
    } else if (name === 'budget') {
      setNewClient({ ...newClient, budget: formatCurrency(value) });
    } else {
      setNewClient({ ...newClient, [name]: value });
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!newClient.name) return;

    setSaving(true);
    try {
      if (editingIndex !== null) {
        const dbId = clients[editingIndex].dbId;
        const { data, error } = await supabase
          .from('clients')
          .update(clientToDb(newClient))
          .eq('id', dbId)
          .select()
          .single();
        if (error) throw error;

        const updated = [...clients];
        updated[editingIndex] = clientFromDb(data);
        setClients(updated);
        setEditingIndex(null);
      } else {
        // user_id is filled in by the database (default auth.uid())
        const { data, error } = await supabase
          .from('clients')
          .insert([clientToDb(newClient)])
          .select()
          .single();
        if (error) throw error;

        setClients([...clients, clientFromDb(data)]);
      }
      setNewClient(emptyClient);
    } catch (error) {
      console.error('Error saving client:', error.code, error.message, error.details, error.hint);
      const hint =
        error.code === '42501'
          ? '\n\nThe database refused this row. Run the latest schema.sql in Supabase, then sign out and sign in again.'
          : '';
      alert('Failed to save client: ' + error.message + hint);
    } finally {
      setSaving(false);
    }
  };

  const handleEditClick = (index) => {
    setNewClient(clients[index]);
    setEditingIndex(index);
  };

  const handleDeleteClick = async (index) => {
    const target = clients[index];
    if (!window.confirm(`Delete client "${target.name}"?`)) return;

    const { error } = await supabase.from('clients').delete().eq('id', target.dbId);
    if (error) {
      alert('Failed to delete client: ' + error.message);
      return;
    }

    setClients(clients.filter((_, i) => i !== index));
    if (editingIndex === index) {
      setEditingIndex(null);
      setNewClient(emptyClient);
    }
  };

  const handleEmailClick = (email) => {
    setDraftRecipient(email);
    setActiveTab('email');
  };

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredClients = clients.filter((client) =>
    [client.name, client.clientId, client.company, client.companyId, client.phone, client.email, client.status, client.budget, client.contract, client.order]
      .some((value) => String(value ?? '').toLowerCase().includes(normalizedSearch))
  );

  return (
    <div className="frame">
      <h2>Clients Management</h2>
      <p className="subtitle">Insert, edit, and manage client records.</p>

      <form className="client-insert-form" onSubmit={handleFormSubmit}>
        <h3>{editingIndex !== null ? '✏️ Edit Client Record' : '➕ Add New Client'}</h3>
        <div className="form-grid">
          <input type="text" name="name" placeholder="Name" value={newClient.name} onChange={handleInputChange} required />
          <input type="text" name="clientId" placeholder="Client ID" value={newClient.clientId} onChange={handleInputChange} required />
          <input type="text" name="company" placeholder="Company" value={newClient.company} onChange={handleInputChange} />
          <input type="text" name="companyId" placeholder="Company ID" value={newClient.companyId} onChange={handleInputChange} />
          <input type="text" name="phone" placeholder="+27 (Phone Number)" value={newClient.phone} onChange={handleInputChange} />
          <input type="email" name="email" placeholder="Email Address" value={newClient.email} onChange={handleInputChange} />
          <select name="status" value={newClient.status} onChange={handleInputChange}>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <input type="text" name="budget" placeholder={`Budget (${settings.currency || 'R'})`} value={newClient.budget} onChange={handleInputChange} />
          <input type="text" name="contract" placeholder="Contract Type" value={newClient.contract} onChange={handleInputChange} />
          <input type="text" name="order" placeholder="Order Number" value={newClient.order} onChange={handleInputChange} />
        </div>
        <div className="form-action-buttons">
          <button type="submit" className="primary-btn add-row-btn" disabled={saving}>
            {saving ? 'Saving...' : editingIndex !== null ? 'Save Changes' : '+ Insert Client Row'}
          </button>
          {editingIndex !== null && (
            <button
              type="button"
              className="cancel-btn"
              onClick={() => {
                setEditingIndex(null);
                setNewClient(emptyClient);
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <input
        className="table-search"
        type="search"
        aria-label="Search clients"
        placeholder="Search clients by name, ID, company, email..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />
      <div className="table-container wide-table">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Client ID</th>
              <th>Company</th>
              <th>Company ID</th>
              <th>Phone</th>
              <th>Email</th>
              <th>Status</th>
              <th>Budget</th>
              <th>Contract Type</th>
              <th>Order</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredClients.length === 0 ? (
              <tr>
                <td colSpan="10" className="empty-table">
                  {clients.length === 0 ? 'No clients added yet. Use the form above to add a row.' : 'No clients match your search.'}
                </td>
              </tr>
            ) : (
              filteredClients.map((client) => {
                const index = clients.indexOf(client);
                return (
                <tr key={client.dbId || index}>
                  <td><strong>{client.name}</strong></td>
                  <td>{client.clientId}</td>
                  <td>{client.company}</td>
                  <td>{client.companyId}</td>
                  <td>{client.phone}</td>
                  <td>
                    {client.email && (
                      <span className="email-link" onClick={() => handleEmailClick(client.email)} title="Click to draft email">
                        {client.email} ✉️
                      </span>
                    )}
                  </td>
                  <td><span className={`badge ${(client.status || 'active').toLowerCase()}`}>{client.status}</span></td>
                  <td>{client.budget ? formatMoney(settings.currency, client.budget) : ''}</td>
                  <td>{client.contract}</td>
                  <td>{client.order}</td>
                  <td>
                    <button className="action-btn" onClick={() => handleEditClick(index)}>Edit</button>
                    <button className="action-btn delete" onClick={() => handleDeleteClick(index)}>Delete</button>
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

export default Clients;