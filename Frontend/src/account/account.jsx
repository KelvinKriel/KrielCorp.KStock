import React, { useState, useEffect } from 'react';
import { useAuth } from '../Auth/useAuth.js';
import { useAccount } from './useAccount.js';
import './account.css';

// derived from the account row: paid or not, and how many grace days are left
const getSubscription = (account) => {
  if (!account) {
    return { isPaid: true, dueDate: '', graceDaysLeft: 7, status: 'Paid' };
  }
  const isPaid = account.is_paid ?? true;
  const dueDate = account.due_date || '';
  const diffDays = dueDate ? Math.floor((Date.now() - new Date(dueDate).getTime()) / (1000 * 60 * 60 * 24)) : 0;
  const graceDaysLeft = Math.min(7, Math.max(0, 7 - diffDays));

  let status = 'Paid';
  if (!isPaid) status = graceDaysLeft > 0 ? 'Grace Period' : 'Unpaid';

  return { isPaid, dueDate, graceDaysLeft, status };
};

function Account() {
  const { user } = useAuth();
  const { account, loading, error, notice, saveAccount, markPaid } = useAccount();

  // state
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [form, setForm] = useState({ name: '', email: user?.email || '', newPassword: '' });
  const [saving, setSaving] = useState(false);

  const subscription = getSubscription(account);

  // fill the form when the account row arrives
  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      name: account?.name || prev.name,
      email: user?.email || account?.email || prev.email
    }));
  }, [account, user?.email]);

  // warn about unpaid subscriptions when the tab opens
  useEffect(() => {
    if (account && !subscription.isPaid) setShowPaymentModal(true);
  }, [account, subscription.isPaid]);

  if (loading) return <p>Loading...</p>;

  // handlers
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    setSaving(true);
    const ok = await saveAccount(form);
    setSaving(false);
    if (ok) setForm((prev) => ({ ...prev, newPassword: '' }));
  };

  const handleMarkAsPaid = async () => {
    const ok = await markPaid();
    if (ok) setShowPaymentModal(false);
  };

  return (
    <div className="frame">
      <div className="account-header">
        <div>
          <h2>Account Settings</h2>
          <p className="subtitle">Manage account details and subscription status.</p>
        </div>

        <div className="subscription-badge-container">
          <span className="badge-label">Monthly Status:</span>
          <span className={`payment-badge ${subscription.status.toLowerCase().replace(' ', '-')}`}>
            {subscription.status === 'Paid' && '✔ Paid & Active'}
            {subscription.status === 'Grace Period' && `⚠ Unpaid (${subscription.graceDaysLeft} Days Grace)`}
            {subscription.status === 'Unpaid' && '❌ Subscription Expired'}
          </span>
        </div>
      </div>

      {error && <p role="alert" className="form-error">{error}</p>}
      {notice && <p className="form-notice">{notice}</p>}

      <form className="account-insert-form" onSubmit={handleSaveAccount}>