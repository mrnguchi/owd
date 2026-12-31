// Called inside the payment transaction, with the SQLite write lock held.
export function reservePickup(connection, order) {
  if (!JSON.parse(order.customer).pickupDeposit) return true;
  const items=JSON.parse(order.items);
  const stock=connection.prepare('SELECT inventory FROM products WHERE id=?');
  if (!items.every(item=>stock.get(item.id)?.inventory>=item.quantity)) return false;
  const take=connection.prepare('UPDATE products SET inventory=inventory-? WHERE id=?');
  for (const item of items) take.run(item.quantity,item.id);
  return true;
}
