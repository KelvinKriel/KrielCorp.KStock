import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient'; // Adjust path if needed
import './settings.css';

// Tables that hold this user's data (account is never exported, imported or wiped)
const DATA_TABLES = ['clients', 'stock', 'invoices', 'emails', 'settings'];

const defaultSettings = { currency: 'R', profitmargin: '', stockThreshold: '' };

function Settings() {
  const [isOpen, setIsOpen] = useState(false);
  const [newSettings, setNewSettings] = useState(defaultSettings);

  // Load this user's settings (RLS only returns their own row)
  useEffect(() => {
    const loadSettings = async () => {
      const { data, error } = await supabase.from('settings').select('*').maybeSingle();
      if (error) {
        console.error('Error loading settings:', error.message);
        return;
      }
      if (data) {
        setNewSettings({
          currency: data.currency || 'R',
          profitmargin: data.profitmargin || '',
          stockThreshold: data.stock_threshold || ''
        });
      }
    };
    loadSettings();
  }, []);

  const getUserId = async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw new Error('You are not signed in.');
    return data.user.id;
  };

  const handleSettingsChange = (e) => {
    const { name, value } = e.target;
    setNewSettings({ ...newSettings, [name]: value });
  };

  const handleSettingsSubmit = async (e) => {
    e.preventDefault();
    try {
      const userId = await getUserId();
      const { error } = await supabase.from('settings').upsert(
        {
          user_id: userId,
          currency: newSettings.currency,
          profitmargin: newSettings.profitmargin,
          stock_threshold: newSettings.stockThreshold
        },
        { onConflict: 'user_id' }
      );
      if (error) throw error;
      alert('Settings successfully updated and saved!');
    } catch (error) {
      console.error('Error saving settings:', error);
      alert('Failed to save settings: ' + error.message);
    }
  };

  const handleExportData = async () => {
    try {
      const exported = {};
      for (const table of DATA_TABLES) {
        const { data, error } = await supabase.from(table).select('*');
        if (error) throw error;
        exported[table] = data || [];
      }

      const blob = new Blob([JSON.stringify(exported, null, 2)], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'KrielStock_Data_Export.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export error:', error);
      alert('Failed to export data: ' + error.message);
    }
  };

  const handleImportData = async () => {
    try {
      const [fileHandle] = await window.showOpenFilePicker({
        types: [{ description: 'KrielStock export', accept: { 'application/json': ['.json'] } }],
        excludeAcceptAllOption: true,
        multiple: false
      });

      const file = await fileHandle.getFile();
      const parsed = JSON.parse(await file.text());
      const userId = await getUserId();

      for (const table of DATA_TABLES) {
        const rows = parsed[table];
        if (!Array.isArray(rows) || rows.length === 0) continue;

        // Drop ids/timestamps so the database issues fresh ones for this user
        const cleaned = rows.map(({ id, user_id, created_at, ...rest }) => ({ ...rest, user_id: userId }));

        const { error } =
          table === 'settings'
            ? await supabase.from(table).upsert(cleaned, { onConflict: 'user_id' })
            : await supabase.from(table).insert(cleaned);
        if (error) throw error;
      }

      alert('Data imported. Reload the page to see everything.');
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error('Import error:', error);
        alert('Error importing file: ' + error.message);
      }
    }
  };

  const handleDeleteAllData = async () => {
    try {
      const userId = await getUserId();
      for (const table of DATA_TABLES) {
        const { error } = await supabase.from(table).delete().eq('user_id', userId);
        if (error) throw error;
      }
      alert('All your data was deleted. Reload the page to refresh.');
      setNewSettings(defaultSettings);
      setIsOpen(false);
    } catch (error) {
      console.error('Wipe error:', error);
      alert('Failed to delete data: ' + error.message);
    }
  };

  return (
    <div className="frame">
      <h3>Settings</h3>
      <p className="subtitle">Adjust your settings here.</p>
      <div className="settings-frame">
        <form className="settings-layout" onSubmit={handleSettingsSubmit}>
          <h2>Workspace & Financial Defaults</h2>

          <div className="form-group">
            <label>Currency</label>
            <select name="currency" value={newSettings.currency} onChange={handleSettingsChange}>
              <option value="R">R (Rand)</option>
              <option value="$">$ (Dollar)</option>
            </select>
          </div>

          <div className="form-group">
            <label>Default Profit Margin</label>
            <input
              type="text"
              name="profitmargin"
              value={newSettings.profitmargin}
              placeholder="Insert Profit Margin (e.g. 30%)"
              onChange={handleSettingsChange}
            />
          </div>

          <h2>Inventory Settings</h2>

          <div className="form-group">
            <label>Stock Threshold</label>
            <input
              type="text"
              name="stockThreshold"
              value={newSettings.stockThreshold}
              placeholder="Stock Threshold"
              onChange={handleSettingsChange}
            />
          </div>

          <div className="form-group" style={{ marginTop: '0.5rem' }}>
            <button type="submit" className="primary-btn">Save Settings</button>
          </div>

          <h2>Data Settings</h2>

          <div className="data-action-group">
            <button type="button" className="action-btn" onClick={handleExportData}>Export All Data</button>
            <button type="button" className="action-btn" onClick={handleImportData}>Import Data</button>
          </div>

          <div style={{ padding: '20px 0' }}>
            <button type="button" className="cancel-btn" onClick={() => setIsOpen(true)}>Delete All Data</button>

            {isOpen && (
              <div className="modal-overlay">
                <div className="modal-content">
                  <h3>⚠ Warning</h3>
                  <p>Are you sure you want to proceed? This action cannot be undone.</p>
                  <div className="modal-actions">
                    <button type="button" className="action-btn" onClick={() => setIsOpen(false)}>Cancel</button>
                    <button type="button" className="danger-btn" onClick={handleDeleteAllData}>Confirm</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

export default Settings;
