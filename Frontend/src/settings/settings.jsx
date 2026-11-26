import React, { useState, useEffect } from 'react';
import { useAppSettings } from './settingsContext';
import './settings.css';

const defaultForm = { currency: 'R', profitmargin: '', stockThreshold: '' };

// The settings themselves are loaded once by useSettings() in KStock.jsx
// and shared with every screen, so the currency changes everywhere at once.
function Settings() {
  const { settings, error, saveSettings, exportData, importData, deleteAllData } = useAppSettings();

  // state
  const [isOpen, setIsOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [fileError, setFileError] = useState('');
  const [form, setForm] = useState(defaultForm);

  // fill the form when the saved settings arrive
  useEffect(() => {
    setForm({
      currency: settings.currency || 'R',
      profitmargin: settings.profitmargin || '',
      stockThreshold: settings.stock_threshold || ''
    });
  }, [settings]);

  // handlers
  const handleSettingsChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
  };

  const handleSettingsSubmit = async (e) => {
    e.preventDefault();
    setNotice('');
    setFileError('');
    const ok = await saveSettings({
      currency: form.currency,
      profitmargin: form.profitmargin,
      stock_threshold: form.stockThreshold
    });
    if (ok) setNotice('Settings successfully updated and saved!');
  };

  const handleExportData = async () => {
    setNotice('');
    setFileError('');
    const exported = await exportData();
    if (!exported) return;

    // turn the data into a file and download it
    const blob = new Blob([JSON.stringify(exported, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'KrielStock_Data_Export.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  const handleImportData = async () => {
    setNotice('');
    setFileError('');
    try {
      const [fileHandle] = await window.showOpenFilePicker({
        types: [{ description: 'KrielStock export', accept: { 'application/json': ['.json'] } }],
        excludeAcceptAllOption: true,
        multiple: false
      });

      const file = await fileHandle.getFile();
      const parsed = JSON.parse(await file.text());

      const ok = await importData(parsed);
      if (ok) setNotice('Data imported. Reload the page to see everything.');
    } catch (err) {
      // closing the file picker is not an error
      if (err.name !== 'AbortError') setFileError('Error importing file: ' + err.message);
    }
  };

  const handleDeleteAllData = async () => {
    setNotice('');
    setFileError('');
    const ok = await deleteAllData();
    if (ok) {
      setNotice('All your data was deleted. Reload the page to refresh.');
      setForm(defaultForm);
      setIsOpen(false);
    }
  };

  const shownError = fileError || error;
