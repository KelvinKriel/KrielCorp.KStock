import React, { useState, useEffect } from 'react';
import { useSuppliers } from './useSuppliers.js';
import './suppliers.css';

const SUPPLIER_TYPES = ['Supplier', 'Headquarters'];
const SUPPLIER_STATUSES = ['Active', 'Inactive'];

const slug = (s) => String(s || '').toLowerCase().replace(/\s+/g, '-');

// SUP-001, SUP-002 ... one higher than the biggest number already used
const nextId = (rows, field, prefix) => {
  const biggest = rows.reduce((max, r) => {
    const n = parseInt(String(r[field] ?? '').replace(/\D/g, ''), 10);
    return Number.isFinite(n) ? Math.max(max, n) : max;
  }, 0);
  return `${prefix}-${String(biggest + 1).padStart(3, '0')}`;
};

const blankSupplier = (rows = []) => ({
  supplier_name: '',
  supplier_id: nextId(rows, 'supplier_id', 'SUP'),
  supplier_email: '',
  supplier_type: 'Supplier',
  phone: '',
  contact_person: '',
  address: '',
  payment_terms: '',
  status: 'Active',
  notes: ''
});

function Suppliers() {
  const { suppliers, loading, error, saveSupplier, deleteSupplier, ordersUsing } = useSuppliers();

  // state
  const [newSupplier, setNewSupplier] = useState(blankSupplier());
  const [editingSupplierId, setEditingSupplierId] = useState(null);
  const [savingSupplier, setSavingSupplier] = useState(false);
  const [supplierSearch, setSupplierSearch] = useState('');
  const [notice, setNotice] = useState('');

  // once the suppliers have loaded, suggest the next free Supplier ID
  useEffect(() => {
    if (!loading) setNewSupplier(blankSupplier(suppliers));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  // handlers
  const handleSupplierInput = (e) => {
    const { name, value } = e.target;
    setNewSupplier((current) => ({ ...current, [name]: value }));
  };

  const handleSupplierSubmit = async (e) => {
    e.preventDefault();
    setNotice('');

    const clean = (v) => String(v ?? '').trim() || null;
    const payload = {
      supplier_name: newSupplier.supplier_name.trim(),
      supplier_id: newSupplier.supplier_id.trim(),
      supplier_email: clean(newSupplier.supplier_email),
      supplier_type: newSupplier.supplier_type,
      phone: clean(newSupplier.phone),
      contact_person: clean(newSupplier.contact_person),
      address: clean(newSupplier.address),
      payment_terms: clean(newSupplier.payment_terms),
      status: newSupplier.status,
      notes: clean(newSupplier.notes)
    };
    if (!payload.supplier_name || !payload.supplier_id) {
      alert('Please fill in the supplier name and supplier ID.');
      return;
    }

    setSavingSupplier(true);
    const saved = await saveSupplier(payload, editingSupplierId);
    setSavingSupplier(false);
    if (!saved) return;

    const updated = editingSupplierId
      ? suppliers.map((s) => (s.id === editingSupplierId ? saved : s))
      : [...suppliers, saved];
    setNotice(editingSupplierId ? 'Supplier updated.' : 'Supplier saved.');
    setEditingSupplierId(null);
    setNewSupplier(blankSupplier(updated));
  };

  const handleSupplierEdit = (row) => {
    setEditingSupplierId(row.id);