import React from 'react';
import { useDashboard } from './useDashboard.js';
import { useAppSettings, formatMoney } from '../settings/settingsContext';
import './dashboard.css';

function Dashboard() {
  const { clients, invoices, stock, loading, error } = useDashboard();
  const { settings } = useAppSettings();
  const money = (amount) => formatMoney(settings.currency, amount);
  const revenue = invoices
    .filter((invoice) => String(invoice.status || '').toLowerCase() === 'paid')
    .reduce((sum, invoice) => sum + (Number(invoice.total) || 0), 0);
  const stockValue = stock.reduce((sum, item) => {
    const qty = Number(item.qty) || 0;
    const sell = parseFloat(String(item.sellprice || '').replace(/[^\d.-]/g, '')) || 0;
    return sum + qty * sell;
  }, 0);

  return (
    <div className="frame">
      <h2>Dashboard</h2>
      {error && <p className="error-text">{error}</p>}
      {loading ? <p>Loading dashboard...</p> : (
        <div className="dashboard-grid">
          <div className="dashboard-card"><span>Paid Revenue</span><strong>{money(revenue)}</strong></div>
          <div className="dashboard-card"><span>Clients</span><strong>{clients.length}</strong></div>
          <div className="dashboard-card"><span>Invoices</span><strong>{invoices.length}</strong></div>
          <div className="dashboard-card"><span>Stock Items</span><strong>{stock.length}</strong></div>
          <div className="dashboard-card"><span>Stock Value</span><strong>{money(stockValue)}</strong></div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
