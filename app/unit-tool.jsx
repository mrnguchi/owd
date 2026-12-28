'use client';
import {useRef,useState} from 'react';
import {Calculator,X} from 'lucide-react';

export default function UnitTool(){
 const ref=useRef(null);
 const [values,set]=useState(['','','','']);
 const [price,freight,other,units]=values.map(Number);
 const valid=values.every(v=>Number.isFinite(+v)&&+v>=0)&&price>0&&units>0&&Number.isInteger(units);
 const format=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'});
 return <>
  <button className="unitLink" onClick={()=>ref.current.showModal()}><Calculator size={18}/>Cost per unit calculator</button>
  <dialog className="unitModal" ref={ref} aria-label="Cost per unit calculator">
   <button aria-label="Close calculator" onClick={()=>ref.current.close()}><X size={19}/></button>
   <p className="kicker">Buyer tools</p><h2>Cost per unit</h2>
   <p>Use the number of items you expect to sell. Leave optional costs blank to count them as zero.</p>
   <div>{['Lot price ($)','Freight ($)','Other costs ($)','Sellable items'].map((label,i)=><label key={label}>{label}<input type="number" min={i===3?1:0} step={i===3?1:0.01} placeholder={['800','90','0','100'][i]} value={values[i]} onChange={e=>set(values.map((v,j)=>j===i?e.target.value:v))}/></label>)}</div>
   <output>{valid?<>{format(price+freight+other)} total <strong>{format((price+freight+other)/units)} per item</strong></>:'Enter a positive lot price and a whole number of sellable items.'}</output>
  </dialog>
 </>
}
