import React, { useEffect, useState } from 'react';
import { useAuth } from '../Auth/useAuth.js';
import { useAccount } from './useAccount.js';
import './account.css';

function Account() {
  const { user } = useAuth();
  const { account, loading, error, notice, saveAccount, markPaid } = useAccount();
  const [form, setForm] = useState({ name: '', email: user?.email || '', newPassword: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm((current) => ({
      ...current,
      name: account?.name || current.name,
      email: user?.email || account?.email || current.email
    }));
  }, [account, user?.email]);

  const change = (e) => setForm((current) => ({ ...current, [e.target.name]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const ok = await saveAccount(form);
    setSaving(false);
    if (ok) setForm((current) => ({ ...current, newPassword: '' }));
  };

  if (loading) return <p>Loading account...</p>;

  return (
    <div className="frame">
      <h2>Account Settings</h2>
      {error && <p role="alert" className="form-error">{error}</p>}
      {notice && <p className="form-notice">{notice}</p>}
      <form className="account-insert-form" onSubmit={submit}>
        <div className="form-grid">
          <input name="name" value={form.name} onChange={change} placeholder="Name" />
          <input name="email" type="email" value={form.email} onChange={change} placeholder="Email" />
          <input name="newPassword" type="password" value={form.newPassword} onChange={change} placeholder="New password" />
        </div>
        <button className="primary-btn" type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Save Account'}
        </button>
      </form>
      <button className="primary-btn" type="button" onClick={markPaid}>Mark Subscription Paid</button>
    </div>
  );
}

export default Account;
