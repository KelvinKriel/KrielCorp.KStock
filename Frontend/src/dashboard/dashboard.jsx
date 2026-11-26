import React, { useMemo } from 'react';
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip } from 'recharts';
import { useDashboard } from './useDashboard.js';
import { formatMoney, useAppSettings } from '../settings/settingsContext';
import './dashboard.css';

// ---------------------------------------------------------------- helpers
// Everything on this page is calculated from the user's real rows. Nothing is hardcoded.

const pad = (n) => String(n).padStart(2, '0');

// "R10.50", "50%", "R 1,234" -> number
const toNum = (v) => {
  const n = parseFloat(String(v ?? '').replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

// Prefer the numeric `total` column; fall back to adding up the line items
const invoiceTotal = (inv) => {
  if (inv.total !== null && inv.total !== undefined) return Number(inv.total) || 0;
  if (Array.isArray(inv.items)) return inv.items.reduce((sum, it) => sum + toNum(it.price), 0);
  return 0;
};

const isPaid = (inv) => String(inv.status || 'Pending').trim().toLowerCase() === 'paid';

// 'YYYY-MM' for an invoice (invoice date, or the day it was saved)
const invoiceMonth = (inv) => String(inv.invoice_date || inv.created_at || '').slice(0, 7);

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// The last `count` calendar months, oldest first, ending with the current month
const lastMonths = (count) => {
  const now = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1);
    return {
      key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`,
      name: d.toLocaleString('en', { month: 'short' }),
      revenue: 0,
      sales: 0
    };
  });
};

// Which of this client's invoices? Match on client ID; only fall back to the name
// when the invoice has no client ID at all.
const invoicesForClient = (client, invoices) =>
  invoices.filter((inv) => {
    if (inv.client_id) return client.clientId && String(inv.client_id) === String(client.clientId);
    return (
      client.name &&
      inv.client_name &&
      String(inv.client_name).toLowerCase() === String(client.name).toLowerCase()
    );
  });

// ---------------------------------------------------------------- component
function Dashboard() {
  const { clients, invoices, stock, loading: loadingExtras, error } = useDashboard();
  const { settings } = useAppSettings();

  const money = (n) => formatMoney(settings.currency, n);

  // ---- revenue & sales per month (last 6 months, from real invoices)
  const monthly = useMemo(() => {
    const months = lastMonths(6);
    const byKey = Object.fromEntries(months.map((m) => [m.key, m]));
    invoices.forEach((inv) => {
      const bucket = byKey[invoiceMonth(inv)];
      if (bucket) {
        if (isPaid(inv)) bucket.revenue += invoiceTotal(inv);
        bucket.sales += 1;
      }
    });
    return months;
  }, [invoices]);

  const thisMonth = monthly[monthly.length - 1];
  const hasInvoices = monthly.some((m) => m.sales > 0);