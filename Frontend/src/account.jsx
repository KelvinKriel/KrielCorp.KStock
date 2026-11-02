import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient'; // Adjust path if needed
import './account.css';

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

function Account({ account, setAccount, authEmail }) {
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [form, setForm] = useState({ name: '', email: authEmail || '', newPassword: '' });
  const [saving, setSaving] = useState(false);

  const subscription = getSubscription(account);

  // Fill the form when the account row arrives
  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      name: account?.name || prev.name,
      email: authEmail || account?.email || prev.email
    }));
  }, [account, authEmail]);

  // Warn about unpaid subscriptions when the tab opens
  useEffect(() => {
    if (account && !subscription.isPaid) setShowPaymentModal(true);
  }, [account, subscription.isPaid]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    if (!account) {
      alert('Account is still loading, try again in a moment.');
      return;
    }
    setSaving(true);

    try {
      const messages = [];

      // 1. Name lives in the account table
      if (form.name !== account.name) {
        const { data, error } = await supabase
          .from('account')
          .update({ name: form.name })
          .eq('id', account.id)
          .select()
          .single();
        if (error) throw error;
        setAccount(data);
        messages.push('Name updated.');
      }

      // 2. Email and password belong to Supabase Auth, never to our own table
      if (form.email && form.email !== authEmail) {
        const { error } = await supabase.auth.updateUser({ email: form.email });
        if (error) throw error;
        messages.push('Check your inbox to confirm the new email address.');
      }

      if (form.newPassword) {
        if (form.newPassword.length < 6) {
          alert('Password must be at least 6 characters.');
          setSaving(false);
          return;
        }
        const { error } = await supabase.auth.updateUser({ password: form.newPassword });
        if (error) throw error;
        messages.push('Password changed.');
        setForm((prev) => ({ ...prev, newPassword: '' }));
      }

      alert(messages.length ? messages.join('\n') : 'Nothing to update.');
    } catch (error) {
      console.error('Error saving account:', error);
      alert('Could not save account: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  // Simulated payment: calls the mark_paid() database function (see schema.sql)
  const handleMarkAsPaid = async () => {
    try {
      const { error } = await supabase.rpc('mark_paid');
      if (error) throw error;

      const { data } = await supabase.from('account').select('*').eq('id', account.id).single();
      if (data) setAccount(data);

      setShowPaymentModal(false);
      alert('Payment confirmed! Monthly subscription active.');
    } catch (error) {
      console.error('Error processing payment:', error);
      alert('Could not process payment: ' + error.message);
    }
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

      <form className="account-insert-form" onSubmit={handleSaveAccount}>
        <h3>Account Info</h3>

        <div className="account-form-grid">
          <div className="form-group">
            <input type="text" name="name" value={form.name} placeholder="Enter Name" onChange={handleInputChange} required />
          </div>

          <div className="form-group">
            <input type="text" value={account?.id || ''} placeholder="Account ID" readOnly disabled />
          </div>

          <div className="form-group">
            <input type="email" name="email" value={form.email} placeholder="Account Email" onChange={handleInputChange} required />
          </div>

          <div className="form-group">
            <input
              type="password"
              name="newPassword"
              value={form.newPassword}
              placeholder="New password (leave blank to keep)"
              onChange={handleInputChange}
              autoComplete="new-password"
            />
          </div>
        </div>

        <div className="account-actions">
          <button type="submit" className="primary-btn save-account-btn" disabled={saving}>
            {saving ? 'Saving...' : 'Save Account'}
          </button>

          {!subscription.isPaid && (
            <button type="button" className="pay-now-btn" onClick={() => setShowPaymentModal(true)}>
              💳 Pay Subscription
            </button>
          )}
        </div>
      </form>

      {showPaymentModal && (
        <div className="modal-overlay">
          <div className="payment-modal">
            <div className="payment-modal-header">
              <h3>⚠️ Monthly Payment Required</h3>
            </div>

            <div className="payment-modal-body">
              {subscription.status === 'Grace Period' ? (
                <>
                  <p>Your subscription payment for this month is overdue.</p>
                  <div className="grace-period-box">
                    <span>You have <strong>{subscription.graceDaysLeft} days remaining</strong> in your 7-day grace period before access is restricted.</span>
                  </div>
                </>
              ) : (
                <>
                  <p className="danger-text">Your 7-day grace period has expired.</p>
                  <p>Please update your monthly subscription payment to continue using KrielStock.</p>
                </>
              )}
            </div>

            <div className="payment-modal-actions">
              {subscription.status === 'Grace Period' && (
                <button type="button" className="secondary-btn" onClick={() => setShowPaymentModal(false)}>
                  Remind Me Later
                </button>
              )}
              <button type="button" className="primary-btn confirm-pay-btn" onClick={handleMarkAsPaid}>
                Pay Now (R)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Account;
