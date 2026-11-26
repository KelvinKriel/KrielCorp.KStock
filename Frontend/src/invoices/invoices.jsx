import React, { useState } from 'react';
import { useInvoices } from './useInvoices.js';
import { useClients } from '../clients/useClients.js';
import { formatMoney, useAppSettings } from '../settings/settingsContext';
import './invoices.css';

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

const getItemQuantity = (item) => Math.max(1, parseInt(item.item_qty, 10) || 1);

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

  const formatCurrency = (amount) => formatMoney(settings.currency, amount);

  // handlers
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    const normalizedValue = value.trim().toLowerCase();
    setNotice('');

    if (name === 'clientName' || name === 'clientId') {
      const matchedClient = clients.find((client) => {
        const clientValue = name === 'clientName' ? client.name : client.clientId;
        return String(clientValue || '').trim().toLowerCase() === normalizedValue;
      });

      if (matchedClient) {
        const companyName = matchedClient.company || '';
        const companyId = matchedClient.companyId || findCompanyId(companyName, invoices, clients);
        setNewInvoice((current) => ({
          ...current,
          clientName: matchedClient.name,
          clientId: matchedClient.clientId,
          companyName,
          companyId
        }));
      } else {
        setNewInvoice((current) => ({