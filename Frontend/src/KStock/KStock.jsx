import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabaseClient';
import Signin from '../signin/signin';
import Account from '../account/account';
import Dashboard from '../dashboard/dashboard';
import Stock from '../stock/stock';
import Clients from '../clients/clients';
import Invoices from '../invoices/invoices';
import Email from '../email/email';
import Settings from '../settings/settings';
import Returns from '../returns/returns';
import Order from '../orders/order';
import Supplierinvoices from '../Supplierinvoices/Supplierinvoices';
import InvoicePage from '../InvoicePage/InvoicePage';
import Suppliers from '../suppliers/suppliers';
import { clientFromDb } from '../dbMappers';
import Whatsapp from '../whatsapp/whatsapp';
import { AppSettingsContext, DEFAULT_APP_SETTINGS } from '../settings/settingsContext';
import './KStock.css';
const logoImage = `${import.meta.env.BASE_URL}StockAppLogo.jpg`;

function KStock() {
  // ALL hooks live at the top, before any early return
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [account, setAccount] = useState(null);
  const [clients, setClients] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_APP_SETTINGS);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [draftRecipient, setDraftRecipient] = useState('');
  const [accountEmail, setAccountEmail] = useState(localStorage.getItem('userEmail') || '');
  // const [unreadCount, setUnreadCount] = useState(0);
  const [isSynced, setIsSynced] = useState(false);

  const userId = session?.user?.id;

  // Keep the Supabase session as the single source of truth for "signed in"
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user?.email) {
      setAccountEmail(session.user.email);
      localStorage.setItem('userEmail', session.user.email);
    }
  }, [session]);

  // Load this user's data once signed in (RLS guarantees only their own rows come back)
  useEffect(() => {
    if (!userId) {
      setAccount(null);
      setClients([]);
      setInvoices([]);
      setSettings(DEFAULT_APP_SETTINGS);
      return;
    }

    const load = async () => {
      const [acc, cl, inv, prefs] = await Promise.all([
        supabase.from('account').select('*').eq('id', userId).maybeSingle(),
        supabase.from('clients').select('*').order('created_at', { ascending: true }),
        supabase.from('invoices').select('*'),
        supabase.from('settings').select('currency, profitmargin, stock_threshold').maybeSingle()
      ]);
      if (acc.error) console.error('Error loading account:', acc.error.message);
      if (cl.error) console.error('Error loading clients:', cl.error.message);
      if (inv.error) console.error('Error loading invoices:', inv.error.message);
      if (prefs.error) console.error('Error loading settings:', prefs.error.message);

      setAccount(acc.data || null);
      setClients((cl.data || []).map(clientFromDb));
      setInvoices(inv.data || []);
      setSettings({ ...DEFAULT_APP_SETTINGS, ...(prefs.data || {}) });
    };
    load();
  }, [userId]);

  /*
  const refreshUnreadCount = useCallback(async () => {
    if (!userId) return;
    const { count, error } = await supabase
      .from('emails')
      .select('id', { count: 'exact', head: true })
      .eq('is_read', false);
    if (!error) setUnreadCount(count || 0);
  }, [userId]);

  useEffect(() => {
    refreshUnreadCount();
    const interval = setInterval(refreshUnreadCount, 60000);
    return () => clearInterval(interval);
  }, [refreshUnreadCount]);
  */

  // "Synced" = Supabase answers a light query
  useEffect(() => {
    if (!userId) return;
    const checkSync = async () => {
      const { error } = await supabase.from('account').select('id').eq('id', userId).limit(1);
      setIsSynced(!error);
    };
    checkSync();
    const interval = setInterval(checkSync, 30000);
    return () => clearInterval(interval);
  }, [userId]);

  const handleTabChange = async (tabName) => {
    setActiveTab(tabName);
    if (tabName === 'email') {
      await supabase.from('emails').update({ is_read: true }).eq('is_read', false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setActiveTab('dashboard');
  };

  if (authLoading) {
    return <div className="frame"><p className="subtitle">Loading...</p></div>;
  }

  if (!session) {
    return <Signin onSigninSuccess={() => {}} setAccountEmail={setAccountEmail} />;
  }

  return (
    <AppSettingsContext.Provider value={{ settings, setSettings }}>
    <div className="KStock-container">
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="logo-placeholder">
            <img src={logoImage} alt="" className="logo-img" />
          </div>
          <div className="user-info">
            <span className="user-name">{account?.name || 'User'}</span>
            <span className="user-role">{accountEmail}</span>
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
            <button className={activeTab === 'email' ? 'nav-btn active' : 'nav-btn'} onClick={() => handleTabChange('email')}>
              📧 Email
              {/* {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>} */}
            </button>
            <button className={activeTab === 'whatsapp' ? 'nav-btn active' : 'nav-btn'} onClick={() => handleTabChange('whatsapp')}>
               WhatsApp
            </button>

          </nav>
          <div className="sidebar-footer">
            <button className={activeTab === 'settings' ? 'nav-btn active' : 'nav-btn'} onClick={() => handleTabChange('settings')}>⚙️ Settings</button>
            <button className={activeTab === 'account' ? 'nav-btn active' : 'nav-btn'} onClick={() => handleTabChange('account')}>👤 Account</button>
            <button className="nav-btn" onClick={handleSignOut}>🚪 Sign Out</button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        {activeTab === 'dashboard' && <Dashboard clients={clients} invoices={invoices} />}
        {activeTab === 'stock' && <Stock />}
        {activeTab === 'clients' && (
          <Clients
            clients={clients}
            setClients={setClients}
            setActiveTab={handleTabChange}
            setDraftRecipient={setDraftRecipient}
          />
        )}
        {activeTab === 'suppliers' && <Suppliers />}
        {activeTab === 'invoice-page' && (
          <InvoicePage invoices={invoices} setInvoices={setInvoices} clients={clients} />
        )}
        {activeTab === 'returns' && <Returns />}
        {activeTab === 'orders' && <Order />}
        {activeTab === 'email' && (
          <Email accountEmail={accountEmail} draftRecipient={draftRecipient} />
        )}
        {activeTab === 'settings' && <Settings />}
        {activeTab === 'account' && (
          <Account
            account={account}
            setAccount={setAccount}
            authEmail={session.user.email}
          />
        )}
      </main>
    </div>
    </AppSettingsContext.Provider>
  );
}

export default KStock;
