import React, { useEffect, useState } from 'react';
import { useAppSettings } from './settingsContext';
import './settings.css';

function Settings() {
  const { settings, error, saveSettings, exportData, importData, deleteAllData } = useAppSettings();
  const [form, setForm] = useState({ currency: 'R', profitmargin: '', stockThreshold: '' });
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setForm({
      currency: settings.currency || 'R',
      profitmargin: settings.profitmargin || '',
      stockThreshold: settings.stock_threshold || ''
    });
  }, [settings]);

  const change = (e) => setForm((current) => ({ ...current, [e.target.name]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    const ok = await saveSettings({
      currency: form.currency,
      profitmargin: form.profitmargin,
      stock_threshold: form.stockThreshold
    });
    if (ok) setNotice('Settings saved.');
  };

  const exportFile = async () => {
    const data = await exportData();
    if (!data) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'KrielStock_Data_Export.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const deleteData = async () => {
    if (window.confirm('Delete all application data?')) {
      if (await deleteAllData()) setNotice('All data deleted.');
    }
  };

  return (
    <div className="frame">
      <h2>Settings</h2>
      {error && <p className="form-error">{error}</p>}
      {notice && <p className="form-notice">{notice}</p>}
      <form className="settings-insert-form" onSubmit={submit}>
        <div className="form-grid">
          <input name="currency" value={form.currency} onChange={change} placeholder="Currency" />
          <input name="profitmargin" value={form.profitmargin} onChange={change} placeholder="Default Profit Margin" />
          <input name="stockThreshold" value={form.stockThreshold} onChange={change} placeholder="Stock Threshold" />
        </div>
        <button className="primary-btn" type="submit">Save Settings</button>
      </form>
      <div className="settings-actions">
        <button className="primary-btn" type="button" onClick={exportFile}>Export Data</button>
        <button className="cancel-btn" type="button" onClick={deleteData}>Delete All Data</button>
      </div>
    </div>
  );
}

export default Settings;
