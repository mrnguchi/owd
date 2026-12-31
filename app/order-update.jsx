'use client';

import { useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Picker } from './shop-controls';
import { updateOrder } from './actions';

const actions = {
  'Record deposit':['Record deposit','I verified the deposit. Reserve the merchandise and email a receipt.'],
  'Collect balance':['Record balance payment','I have collected the remaining balance in full. Send a final receipt.'],
  Paid: ['Mark paid', 'I verified the payment and want to send a payment confirmation.'],
  Cancelled: ['Cancel order', 'Cancel this order and return the items to stock.'],
  Fulfilled: ['Mark fulfilled', 'The order is complete and ready for a fulfillment notification.']
};

function Submit({ action }) {
  const { pending } = useFormStatus();
  return <button disabled={pending || !action} className="jax-btn">{pending ? 'Saving…' : action?.[0] || 'Update status'}</button>;
}

export function OrderUpdate({ id, current, statuses }) {
  const [status, setStatus] = useState(current);
  const action = status === current ? null : actions[status];
  return <form className="form" action={updateOrder}>
    <input type="hidden" name="id" value={id} />
    <Picker name="status" label="Order status" value={current} options={[current, ...statuses].map(s => [s,s])} onChange={setStatus} />
    {action && <label key={status} style={{display:'flex', alignItems:'center', gap:10}}>
      <input type="checkbox" required style={{width:18,height:18,flexShrink:0,accentColor:'#cc4300'}} />
      {action[1]}
    </label>}
    <Submit action={action}/>
  </form>;
}
