import { createContext, useContext } from 'react';

export const DEFAULT_APP_SETTINGS = {
  currency: 'R',
  profitmargin: '',
  stock_threshold: '0'
};

// KStock.jsx fills this with everything useSettings() returns,
// so any screen can read settings with useAppSettings().
export const AppSettingsContext = createContext({
  settings: DEFAULT_APP_SETTINGS,
  loading: false,
  error: '',
  saveSettings: async () => false,
  exportData: async () => null,
  importData: async () => false,
  deleteAllData: async () => false
});

export const useAppSettings = () => useContext(AppSettingsContext);

export const formatMoney = (currency, amount) => {
  const numericAmount = typeof amount === 'number'
    ? amount
    : Number(String(amount ?? '').replace(/[^\d.-]/g, '')) || 0;
  return `${currency || 'R'} ${numericAmount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
};
