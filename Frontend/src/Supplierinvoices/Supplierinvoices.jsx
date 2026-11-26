import React, { useState } from 'react';
import { useSupplierInvoices } from './useSupplierInvoices.js';
import { formatMoney, useAppSettings } from '../settings/settingsContext';
import './suppliers.css';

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
  total: '',
  status: 'Unpaid',
  paid_date: '',
  notes: ''
});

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

  // derived
  const editingRow = invoices.find((i) => i.id === editingId) || null;
  const selectedSupplier = suppliers.find((s) => s.supplier_id === newInvoice.supplier_id) || null;
  const ordersOfSupplier = orders.filter((o) => o.supplier_id === newInvoice.supplier_id);
  const supplierOptions = suppliers.filter((s) => s.status !== 'Inactive' || s.supplier_id === newInvoice.supplier_id);

  // handlers
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNotice('');

    if (name === 'supplier_id') {
      setNewInvoice((current) => ({ ...current, supplier_id: value, order_id: '' }));
      return;
    }
    if (name === 'order_id') {
      const order = orders.find((o) => o.order_id === value && o.supplier_id === newInvoice.supplier_id);
      setNewInvoice((current) => ({
        ...current,
        order_id: value,
        // fill in the total from the order, but never overwrite one the user already typed
        total: current.total === '' && order?.total ? String(order.total) : current.total
      }));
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
    }
  };

  
  