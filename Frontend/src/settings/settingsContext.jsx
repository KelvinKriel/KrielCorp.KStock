import { createContext, useContext } from 'react';

export const DEFAULT_APP_SETTINGS = {
  currency: 'R',
  profitmargin: '',
  stock_threshold: ''
};

export const AppSettingsContext = createContext({
  settings: DEFAULT_APP_SETTINGS,
  setSettings: () => {}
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