import React, { useState, useEffect } from 'react';
import { useOrders } from './useOrders.js';
import { formatMoney, useAppSettings } from '../settings/settingsContext';
import './order.css';

const ORDER_STATUSES = ['Draft', 'Sent', 'Confirmed', 'Partially received', 'Received', 'Cancelled'];

const pad = (n) => String(n).padStart(2, '0');
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const slug = (s) => String(s || '').toLowerCase().replace(/\s+/g, '-');

// PO-001, PO-002 ... one higher than the biggest number already used
const nextId = (rows, field, prefix) => {
  const biggest = rows.reduce((max, r) => {
    const n = parseInt(String(r[field] ?? '').replace(/\D/g, ''), 10);
    return Number.isFinite(n) ? Math.max(max, n) : max;
  }, 0);
  return `${prefix}-${String(biggest + 1).padStart(3, '0')}`;
};

const blankOrder = (rows = [], orderedBy = '') => ({
  order_id: nextId(rows, 'order_id', 'PO'),
  supplier_id: '',
  ordered_by: orderedBy,
  order_date: todayISO(),
  due_date: '',
  items: [],
  status: 'Draft',
  notes: ''
});

const blankEntry = { stockIndex: '', productid: '', name: '', qty: '1', unit_cost: '' };

const lineTotal = (it) => (Number(it.qty) || 0) * (Number(it.unit_cost) || 0);

function Orders() {
  const { suppliers, orders, stockList, accountName, loading, error, saveOrder, deleteOrder } = useOrders();
  const { settings } = useAppSettings();
  const money = (amount) => formatMoney(settings.currency, amount);

  // state
  const [newOrder, setNewOrder] = useState(blankOrder());
  const [entry, setEntry] = useState(blankEntry);
  const [editingOrderId, setEditingOrderId] = useState(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const [orderSearch, setOrderSearch] = useState('');
  const [notice, setNotice] = useState('');

  // once the data has loaded, suggest the next Order ID and fill in "Ordered by"
  useEffect(() => {
    if (!loading) setNewOrder(blankOrder(orders, accountName));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  // derived
  const editingOrder = orders.find((o) => o.id === editingOrderId) || null;
  const selectedSupplier = suppliers.find((s) => s.supplier_id === newOrder.supplier_id) || null;
  const orderTotal = newOrder.items.reduce((sum, it) => sum + lineTotal(it), 0);

  // Active suppliers only, plus whichever supplier this order already uses
  const supplierOptions = suppliers.filter((s) => s.status !== 'Inactive' || s.supplier_id === newOrder.supplier_id);

  // handlers
  const handleOrderInput = (e) => {
    const { name, value } = e.target;
    setNotice('');
    setNewOrder((current) => ({ ...current, [name]: value }));
  };

  const handleEntryStock = (e) => {
    const value = e.target.value;
    if (value === '') {
      setEntry(blankEntry);
    } else if (value === 'custom') {
      setEntry({ ...blankEntry, stockIndex: 'custom' });
    } else {
      const item = stockList[Number(value)];
      setEntry({
        stockIndex: value,
        productid: item.productid,
        name: item.name,