'use client';
import {useFormStatus} from 'react-dom';
import {ArrowRight} from 'lucide-react';

export default function SendMessage(){
  const {pending}=useFormStatus();
  return <button className="jax-btn" type="submit" disabled={pending}>{pending?'Sending…':'Send message'}<ArrowRight size={18}/></button>
}
