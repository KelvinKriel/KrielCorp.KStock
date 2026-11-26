import React, { useState } from 'react';
import { useClients } from './useClients.js';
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

function Clients({ setActiveTab, setDraftRecipient }) {
  const { clients, loading, error, addClient, updateClient, deleteClient } = useClients();
  const { settings } = useAppSettings();

  // state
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

  // handlers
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
    const ok =
      editingIndex !== null
        ? await updateClient(clients[editingIndex].dbId, newClient)
        : await addClient(newClient);
    setSaving(false);

    if (ok) {
      setEditingIndex(null);
      setNewClient(emptyClient);
    }
  };

  const handleEditClick = (index) => {
    setNewClient(clients[index]);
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

  const handleEmailClick = (email) => {
    setDraftRecipient(email);
    setActiveTab('email');
  };

  // derived
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredClients = clients.filter((client) =>