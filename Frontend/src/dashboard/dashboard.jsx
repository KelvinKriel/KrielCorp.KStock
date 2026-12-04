import React, { useMemo } from 'react';
import { ResponsiveContainer, BarChart, Bar, Cell, LineChart, Line, XAxis, YAxis, Tooltip } from 'recharts';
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

// An order counts as an expense once it is placed. Drafts (not sent yet) and cancelled orders do not.
// Change this list if you want a different rule.
const NOT_EXPENSE_STATUSES = ['draft', 'cancelled'];
const isExpense = (order) => !NOT_EXPENSE_STATUSES.includes(String(order.status || '').trim().toLowerCase());

// 'YYYY-MM' for an order (the order date)
const orderMonth = (order) => String(order.order_date || '').slice(0, 7);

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
  const { clients, invoices, stock, orders, loading: loadingExtras, error } = useDashboard();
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
  const outstanding = invoices.filter((inv) => !isPaid(inv)).reduce((sum, inv) => sum + invoiceTotal(inv), 0);

  // ---- expenses: the total of every order placed in the Orders section (last 6 months for the chart)
  const expenses = useMemo(() => {
    const months = lastMonths(6).map((m) => ({ key: m.key, name: m.name, expense: 0 }));
    const byKey = Object.fromEntries(months.map((m) => [m.key, m]));
    let total = 0;
    let count = 0;
    orders.filter(isExpense).forEach((order) => {
      const amount = Number(order.total) || 0;
      total += amount;
      count += 1;
      const bucket = byKey[orderMonth(order)];
      if (bucket) bucket.expense += amount;
    });
    return { months, total, count, thisMonth: months[months.length - 1].expense };
  }, [orders]);

  // ---- monthly profit = paid invoices (revenue) minus orders placed (expenses), per month
  const profit = useMemo(() => {
    const months = monthly.map((m, i) => ({
      name: m.name,
      profit: Math.round((m.revenue - expenses.months[i].expense) * 100) / 100
    }));
    return { months, thisMonth: months[months.length - 1].profit };
  }, [monthly, expenses]);

  // negative amounts show with a minus sign in front: -R 100.00
  const signedMoney = (n) => `${n < 0 ? '-' : ''}${money(Math.abs(n))}`;

  // ---- profit margin (from the stock's buy and sell prices)
  const margin = useMemo(() => {
    const margins = stock
      .map((item) => ({ buy: toNum(item.buyprice), sell: toNum(item.sellprice) }))
      .filter((p) => p.buy > 0 && p.sell > 0)
      .map((p) => ((p.sell - p.buy) / p.buy) * 100);
    if (margins.length === 0) return { average: null, count: 0 };
    return { average: margins.reduce((a, b) => a + b, 0) / margins.length, count: margins.length };
  }, [stock]);

  const targetText = String(settings.profitmargin ?? '').trim();
  const target = targetText ? toNum(targetText) : null;
  const marginBar =
    margin.average === null
      ? 0
      : Math.max(0, Math.min(100, target ? (margin.average / target) * 100 : margin.average));

  // ---- low stock (uses the Stock Threshold from Settings)
  const thresholdText = String(settings.stock_threshold ?? '').trim();
  const hasThreshold = thresholdText !== '0';
  const lowStock = useMemo(() => {
    if (!hasThreshold) return [];
    const limit = toNum(thresholdText);
    return stock.filter((item) => toNum(item.qty) <= limit);
  }, [stock, hasThreshold, thresholdText]);

  // ---- clients
  const activeClients = clients.filter((c) => c.status === 'Active').length;

  const clientRows = useMemo(() => {
    const today = todayISO();
    return clients.map((client) => {
      const mine = invoicesForClient(client, invoices);
      const unpaid = mine.filter((inv) => !isPaid(inv));
      const overdue = unpaid.some((inv) => /^\d{4}-\d{2}-\d{2}$/.test(inv.due_date || '') && inv.due_date < today);

      let label = 'Paid';
      let className = 'paid';
      if (mine.length === 0) {
        label = 'No invoices';
        className = 'inactive';
      } else if (overdue) {
        label = 'Overdue';
        className = 'overdue';
      } else if (unpaid.length > 0) {
        label = 'Pending';
        className = 'pending';
      }

      return {
        key: client.dbId || client.clientId || client.name,
        name: client.name,
        label,
        className,
        invoiceCount: mine.length,
        owing: unpaid.reduce((sum, inv) => sum + invoiceTotal(inv), 0)
      };
    });
  }, [clients, invoices]);

  const emptyNote = (text) => <p className="stat-sub">{text}</p>;

  return (
    <div className="frame">
      <h2>Dashboard Overview</h2>
      <p className="subtitle">Welcome to the dashboard</p>

      {error && <p role="alert" className="form-error">{error}</p>}

      <div className="dashboard-grid">
        {/* Monthly Revenue */}
        <div className="widget-card">
          <h3>Monthly Revenue</h3>
          <span className="stat-value">{money(thisMonth.revenue)}</span>
          <span className="stat-sub">Outstanding overall: {money(outstanding)}</span>
          <div className="recharts-wrapper">
            {hasInvoices ? (
              <ResponsiveContainer width="100%" height={110}>
                <BarChart data={monthly}>
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => [money(v), 'Revenue']} cursor={{ fill: 'rgba(0,0,0,0.05)' }} />
                  <Bar dataKey="revenue" fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              emptyNote('No invoices yet. Create one to see revenue here.')
            )}
          </div>
        </div>

        {/* Monthly Sales */}
        <div className="widget-card">
          <h3>Monthly Sales</h3>
          <span className="stat-value">
            {thisMonth.sales} {thisMonth.sales === 1 ? 'Invoice' : 'Invoices'} This Month
          </span>
          <div className="recharts-wrapper">
            {hasInvoices ? (
              <ResponsiveContainer width="100%" height={110}>
                <LineChart data={monthly}>
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                  <YAxis hide allowDecimals={false} domain={[0, 'auto']} />
                  <Tooltip formatter={(v) => [v, 'Invoices']} />
                  <Line type="monotone" dataKey="sales" stroke="#16a34a" strokeWidth={3} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              emptyNote('No invoices yet.')
            )}
          </div>
        </div>

        {/* Expenses (orders placed) */}
        <div className="widget-card">
          <h3>Expenses</h3>
          <span className="stat-value">{money(expenses.total)}</span>
          <span className="stat-sub">
            This month: {money(expenses.thisMonth)} · {expenses.count} {expenses.count === 1 ? 'order' : 'orders'} placed
          </span>
          <div className="recharts-wrapper">
            {loadingExtras ? (
              emptyNote('Loading...')
            ) : expenses.count > 0 ? (
              <ResponsiveContainer width="100%" height={110}>
                <BarChart data={expenses.months}>
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => [money(v), 'Expenses']} cursor={{ fill: 'rgba(0,0,0,0.05)' }} />
                  <Bar dataKey="expense" fill="#d97706" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              emptyNote('No orders placed yet. Orders you send from the Orders tab show up here.')
            )}
          </div>
        </div>

        {/* Monthly Profit (paid invoices minus orders) */}
        <div className="widget-card">
          <h3>Monthly Profit</h3>
          <span className="stat-value" style={{ color: profit.thisMonth < 0 ? '#dc2626' : undefined }}>
            {signedMoney(profit.thisMonth)}
          </span>
          <span className="stat-sub">
            This month: {money(thisMonth.revenue)} paid in − {money(expenses.thisMonth)} spent on orders
          </span>
          <div className="recharts-wrapper">
            {loadingExtras ? (
              emptyNote('Loading...')
            ) : hasInvoices || expenses.count > 0 ? (
              <ResponsiveContainer width="100%" height={110}>
                <BarChart data={profit.months}>
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => [signedMoney(v), 'Profit']} cursor={{ fill: 'rgba(0,0,0,0.05)' }} />
                  <Bar dataKey="profit" radius={[4, 4, 0, 0]}>
                    {profit.months.map((m) => (
                      <Cell key={m.name} fill={m.profit < 0 ? '#dc2626' : '#16a34a'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              emptyNote('Paid invoices and placed orders will show your profit here.')
            )}
          </div>
        </div>

        {/* Profit Margins */}
        <div className="widget-card">
          <h3>Profit Margins</h3>
          <div className="chart-content">
            {loadingExtras ? (
              <span className="stat-sub">Loading...</span>
            ) : margin.average === null ? (
              <>
                <span className="stat-value">N/A</span>
                <span className="stat-sub">Add stock with buy and sell prices to see your margin.</span>
              </>
            ) : (
              <>
                <span className="stat-value">{margin.average.toFixed(1)}%</span>
                <span className="stat-sub">
                  {target ? `Target: ${target.toFixed(1)}%` : 'Set a target margin in Settings'} · {margin.count}{' '}
                  {margin.count === 1 ? 'product' : 'products'}
                </span>
                <div className="progress-bar-container">
                  <div className="progress-fill" style={{ width: `${marginBar}%` }}></div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Total Clients */}
        <div className="widget-card">
          <h3>Total Clients</h3>
          <div className="chart-content">
            <span className="stat-value">{clients.length} Total Clients</span>
            <span className="stat-sub">Active: {activeClients}</span>
          </div>
        </div>

        {/* Low Stock */}
        <div className="widget-card">
          <h3>Low Stock</h3>
          <div className="chart-content">
            {loadingExtras ? (
              <span className="stat-sub">Loading...</span>
            ) : !hasThreshold ? (
              emptyNote('Set a Stock Threshold in Settings to see low stock items.')
            ) : lowStock.length === 0 ? (
              <>
                <span className="stat-value">0 Items</span>
                <span className="stat-sub">Nothing at or below {toNum(thresholdText)} units.</span>
              </>
            ) : (
              <>
                <span className="stat-value">
                  {lowStock.length} {lowStock.length === 1 ? 'Item' : 'Items'}
                </span>
                <div className="clients-scroll-frame">
                  {lowStock.map((item, index) => (
                    <div key={item.productid || index} className="clients-row-item">
                      <span className="clients-name">{item.name}</span>
                      <span className="stat-sub">Qty: {item.qty || 0}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Client Invoice Status */}
        <div className="widget-card clients-status-card">
          <h3>Clients Invoice Status</h3>
          <div className="clients-scroll-frame">
            {clientRows.length === 0 ? (
              <p className="stat-sub">No clients added yet.</p>
            ) : (
              clientRows.map((row) => (
                <div key={row.key} className="clients-row-item">
                  <span className="clients-name">
                    {row.name}
                    {row.owing > 0 && <small className="sub-text"> · owes {money(row.owing)}</small>}
                  </span>
                  <span
                    className={`badge ${row.className}`}
                    style={row.className === 'overdue' ? { background: '#fee2e2', color: '#b91c1c' } : undefined}
                  >
                    {row.label}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;