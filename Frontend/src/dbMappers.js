// Converts between the camelCase shapes the forms use and the snake_case columns in Supabase.

export const clientFromDb = (r) => ({
  dbId: r.id,
  name: r.name || '',
  clientId: r.client_id || '',
  company: r.company || '',
  companyId: r.company_id || '',
  phone: r.phone || '',
  email: r.email || '',
  status: r.status || 'Active',
  budget: r.budget || '',
  contract: r.contract || '',
  order: r.order_no || ''
});

export const clientToDb = (c) => ({
  name: c.name,
  client_id: c.clientId,
  company: c.company,
  company_id: c.companyId,
  phone: c.phone,
  email: c.email,
  status: c.status || 'Active',
  budget: c.budget,
  contract: c.contract,
  order_no: c.order
});

export const stockFromDb = (r) => ({
  dbId: r.id,
  name: r.name || '',
  id: r.productid || '',
  supplier: r.supplier || '',
  location: r.location || '',
  buyPrice: r.buyprice || '',
  sellPrice: r.sellprice || '',
  profitPerc: r.profitperc || '',
  receiveDate: r.receivedate || '',
  inStock: r.in_stock || '',
  qty: r.qty || ''
});

export const stockToDb = (s) => ({
  name: s.name,
  productid: s.id,
  supplier: s.supplier,
  location: s.location,
  buyprice: s.buyPrice,
  sellprice: s.sellPrice,
  profitperc: s.profitPerc,
  receivedate: s.receiveDate,
  in_stock: s.inStock,
  qty: s.qty
});
