import React, { useState, useEffect, useMemo } from 'react';
import { useReturns } from './useReturns.js';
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

function Returns() {
  const { returns, invoices, clients, stockIds, loading, error, saveReturn, deleteReturn } = useReturns();
  const { settings } = useAppSettings();
  const money = (amount) => formatMoney(settings.currency, amount);

  // state
  const [newReturn, setNewReturn] = useState(blankReturn());
  const [itemIndex, setItemIndex] = useState(''); // which line of the chosen invoice is being returned
  const [editingId, setEditingId] = useState(null); // database id of the return being edited
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // once the returns have loaded, suggest the next Return ID
  useEffect(() => {
    if (!loading) setNewReturn(blankReturn(returns));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  // derived
  const editingRow = returns.find((r) => r.id === editingId) || null;
  const locked = Boolean(editingRow?.restocked); // already added back to stock: product, qty, condition are fixed

  // the chosen invoice and its lines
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