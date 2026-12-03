import React, { useState } from 'react';
import Account from '../account/account';
import Dashboard from '../dashboard/dashboard';
import Stock from '../stock/stock';
import Clients from '../clients/clients';
import Settings from '../settings/settings';
import Returns from '../returns/returns';
import Order from '../orders/order.jsx';
import InvoicePage from '../InvoicePage/InvoicePage';
import Suppliers from '../suppliers/suppliers';
import { AppSettingsContext } from '../settings/settingsContext';
import { useKStock } from './useKStock.js';
import './KStock.css';

const logoImage = `${import.meta.env.BASE_URL}KrielCorpLogo.jpeg`;

// The main window: sidebar on the left, the open tab on the right.
// Each tab loads its own data with its own use...js hook.
function KStock() {
  const { user, account, appSettings, isSynced, signOut, markEmailsRead } = useKStock();

  // state: which tab is open, and who an email draft is going to (for the email tab, once it exists)
  const [activeTab, setActiveTab] = useState('dashboard');
  const [draftRecipient, setDraftRecipient] = useState('');

  // handlers
  const handleTabChange = async (tabName) => {
    setActiveTab(tabName);
    if (tabName === 'email') await markEmailsRead();
  };

  // signing out clears the session, and App then shows the sign-in screen
  const handleSignOut = async () => {
    await signOut();
  };

  return (
    <AppSettingsContext.Provider value={appSettings}>
      <div className="KStock-container">
        <aside className="sidebar">
          <div className="sidebar-header">
            <div className="logo-placeholder">
              <img src={logoImage} alt="" className="logo-img" />
            </div>
            <div className="user-info">
              <span className="user-name">{account?.name || user?.user_metadata?.name || 'User'}</span>
              <span className="user-role">{user?.email}</span>
              <div className="syn-status-container">
                <span className={isSynced ? 'sync-dot synced' : 'sync-dot offline'}></span>
                <span className="sync-text">{isSynced ? 'Synced to DB' : 'Offline / Unsynced'}</span>
              </div>
            </div>
          </div>

          <div className="sidebar-scroll">
            <nav className="sidebar-nav">
              <button className={activeTab === 'dashboard' ? 'nav-btn active' : 'nav-btn'} onClick={() => handleTabChange('dashboard')}>📊 Dashboard</button>
              <button className={activeTab === 'stock' ? 'nav-btn active' : 'nav-btn'} onClick={() => handleTabChange('stock')}>📃 Stock Count</button>
              <button className={activeTab === 'clients' ? 'nav-btn active' : 'nav-btn'} onClick={() => handleTabChange('clients')}>👥 Clients</button>
              <button className={activeTab === 'suppliers' ? 'nav-btn active' : 'nav-btn'} onClick={() => handleTabChange('suppliers')}>🤝 Suppliers</button>
              <button className={activeTab === 'invoice-page' ? 'nav-btn active' : 'nav-btn'} onClick={() => handleTabChange('invoice-page')}>📑 Invoice Page</button>
              <button className={activeTab === 'returns' ? 'nav-btn active' : 'nav-btn'} onClick={() => handleTabChange('returns')}>↩️ Returns</button>
              <button className={activeTab === 'orders' ? 'nav-btn active' : 'nav-btn'} onClick={() => handleTabChange('orders')}>📦 Orders</button>
            </nav>
            <div className="sidebar-footer">
              <button className={activeTab === 'settings' ? 'nav-btn active' : 'nav-btn'} onClick={() => handleTabChange('settings')}>⚙️ Settings</button>
              <button className={activeTab === 'account' ? 'nav-btn active' : 'nav-btn'} onClick={() => handleTabChange('account')}>👤 Account</button>
              <button className="nav-btn" onClick={handleSignOut}>🚪 Sign Out</button>
            </div>
          </div>
        </aside>

        <main className="main-content">
          {activeTab === 'dashboard' && <Dashboard />}
          {activeTab === 'stock' && <Stock />}
          {activeTab === 'clients' && (
            <Clients setActiveTab={handleTabChange} setDraftRecipient={setDraftRecipient} />
          )}
          {activeTab === 'suppliers' && <Suppliers />}
          {activeTab === 'invoice-page' && <InvoicePage />}
          {activeTab === 'returns' && <Returns />}
          {activeTab === 'orders' && <Order />}
          {activeTab === 'settings' && <Settings />}
          {activeTab === 'account' && <Account />}
        </main>
      </div>
    </AppSettingsContext.Provider>
  );
}

export default KStock;
