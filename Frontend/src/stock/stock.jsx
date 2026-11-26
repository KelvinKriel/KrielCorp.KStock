import React, { useState, useEffect } from 'react';
import { useStock } from './useStock.js';
import { formatMoney, useAppSettings } from '../settings/settingsContext';
import './stock.css';

const emptyStock = {
  name: '',
  id: '',
  supplier: '',
  location: '',
  buyPrice: '',
  sellPrice: '',
  profitPerc: '',
  receiveDate: '',
  inStock: '',
  qty: ''
};

const toNum = (s) => parseFloat(String(s ?? '').replace(/[^\d.]/g, '')) || 0;
const round2 = (n) => Math.round(n * 100) / 100;

function Stock() {
  const { stock, loading, error, addStock, updateStock, deleteStock } = useStock();
  const { settings } = useAppSettings();
  const currency = settings.currency || 'R';
  const defaultProfit = String(settings.profitmargin || '').trim();

  // state
  const [newStock, setNewStock] = useState(() => ({ ...emptyStock, profitPerc: defaultProfit }));
  const [editingIndex, setEditingIndex] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // start new rows with the default profit % from Settings
  useEffect(() => {
    setNewStock((current) => current.profitPerc || editingIndex !== null
      ? current
      : { ...current, profitPerc: defaultProfit });
  }, [defaultProfit, editingIndex]);

  // handlers
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewStock((currentStock) => {
      const updatedStock = { ...currentStock, [name]: value };
      if (name === 'buyPrice' || name === 'profitPerc') {
        const buy = toNum(updatedStock.buyPrice);
        const profitValue = String(updatedStock.profitPerc || defaultProfit).trim();
        if (buy && profitValue) {
          const profit = toNum(profitValue);
          updatedStock.sellPrice = `${currency}${round2(buy + (buy * profit) / 100)}`;
        }
      }
      return updatedStock;
    });
  };

  const handleStockSubmit = async (e) => {
    e.preventDefault();
    if (!newStock.name) return;

    // work out whichever of sell price / profit % was left blank
    const buy = toNum(newStock.buyPrice);
    let profit = toNum(newStock.profitPerc);
    let sell = toNum(newStock.sellPrice);
    if (!sell && buy && profit) sell = round2(buy + (buy * profit) / 100);
    if (!profit && buy && sell) profit = round2(((sell - buy) / buy) * 100);

    const finalStockItem = {
      ...newStock,
      buyPrice: `${currency}${buy}`,
      sellPrice: `${currency}${sell}`,
      profitPerc: `${profit}%`
    };

    setSaving(true);
    const ok =
      editingIndex !== null
        ? await updateStock(stock[editingIndex].dbId, finalStockItem)
        : await addStock(finalStockItem);
    setSaving(false);

    if (ok) {
      setEditingIndex(null);
      setNewStock({ ...emptyStock, profitPerc: defaultProfit });
    }
  };

  const handleEditClick = (index) => {
    setNewStock(stock[index]);
    setEditingIndex(index);
  };

  const handleDeleteClick = async (index) => {
    const target = stock[index];