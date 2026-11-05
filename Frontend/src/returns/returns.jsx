import { useState } from 'react';
import './returns.css';

function Returns() {
  const [newReturn, setNewReturn] = useState({
    return_id: '',
    invoice_id: '',
    client_id: '',
    client_name: '',
    product_id: '',
    product_name: '',
    qty: '',
    reason: '',
    condition: '',
    restock: true,
    refund_amount: '',
    return_date: '',
    status: 'Pending'
  });
  const handleInputChange({
    
  });
  return <div className="frame returns-window" />;
}

export default Returns;
