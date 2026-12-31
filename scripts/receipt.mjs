import PDFDocument from 'pdfkit';
import {fileURLToPath} from 'node:url';

const usd=c=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100);
const date=t=>new Date(t).toLocaleDateString('en-US',{timeZone:'America/Los_Angeles',dateStyle:'medium'});
export function receipt(db,mail){
  const order=db.prepare('SELECT * FROM orders WHERE id=?').get(mail.order_id);
  const payment=db.prepare('SELECT * FROM payments WHERE order_id=?').get(order.id);
  const options=db.prepare('SELECT * FROM order_options WHERE order_id=?').get(order.id);
  // Retrying the deposit email must still produce its original receipt.
  const final=mail.stage==='balance'?db.prepare('SELECT * FROM pickup_balances WHERE order_id=?').get(order.id):null;
  const customer=JSON.parse(order.customer), items=JSON.parse(order.items);
  const amount=final?.amount??payment.amount, balance=order.total-payment.amount-(final?.amount||0);
  const ref=order.id.slice(0,12).toUpperCase();
  const doc=new PDFDocument({size:'LETTER',margin:0,info:{Title:'Payment receipt • '+ref,Author:'Outlet Wholesale Distributors'}});
  const chunks=[];
  const result=new Promise((resolve,reject)=>{
    doc.on('data',b=>chunks.push(b));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));
  });
  const ink='#252629',muted='#60646a',accent='#bf4009';
  const text=(str,x,y,w,size=12,bold=false,color=ink,align='left')=>doc.font(bold?'Helvetica-Bold':'Helvetica').fontSize(size).fillColor(color).text(String(str),x,y,{width:w,align,lineGap:2});
  const rect=(x,y,w,h,c)=>doc.rect(x,y,w,h).fill(c);
  let page=0,y;
  function header(){
    if(page++) doc.addPage();
    rect(0,0,612,7,accent);
    doc.image(fileURLToPath(new URL('../public/brand/outlet-logo-transparent.png',import.meta.url)),36,24,{fit:[190,62],valign:'center'});
    text('Payment receipt',240,34,330,24,true,ink,'right');
    text('Order #'+ref,245,65,325,12,false,muted,'right');
    rect(42,718,528,1,'#dddddd');
    text('Outlet Wholesale Distributors',42,735,450,11,true);
    text('sales@outletwholesaledistrubutors.com   /   (252) 375-8304',42,752,452,10,false,muted);
    text('Page '+page,480,737,90,10,false,muted,'right');
    y=104;
  }
  function columns(){
    rect(42,y,528,32,'#f1f2f3');
    for(const [name,x,w] of [['ITEM',54,264],['QTY',322,42],['UNIT PRICE',366,90],['AMOUNT',458,100]]) text(name,x,y+11,w,10,true,muted,x===54?'left':'right');
    y+=45;
  }
  header();
  rect(42,y,528,92,ink);rect(42,y,5,92,'#ff681c');
  text(balance?'DEPOSIT RECEIVED':'PAID IN FULL',61,122,275,11,true,'#ffab76');
  text(usd(amount),60,145,285,28,true,'white');
  text(date(final?.paid_at||payment.paid_at||mail.created),350,125,200,13,true,'white','right');
  text(final?'Warehouse pickup':customer.paymentPreference||payment.provider,330,150,220,12,false,'white','right');
  text('CUSTOMER',42,221,230,10,true,muted);
  text('DELIVERY',362,221,205,10,true,muted);
  text(({warehouse_pickup:'Warehouse pickup',freight_review:'Standard freight',export_coordination:'Export coordination'})[options?.delivery]||'See order details',362,239,208,13,true);
  text(customer.name||'Customer',42,239,300,13,true);
  text(customer.email||'',42,doc.y+3,300,11,false,muted);
  y=Math.max(291,doc.y+22);columns();
  for(const item of items){
    const h=doc.font('Helvetica-Bold').fontSize(12).heightOfString(item.title,{width:258,lineGap:2})+24;
    if(y+h>700){header();columns()}
    text(item.title,54,y,258,12,true);
    text(item.quantity,322,y,42,12,false,ink,'right');
    text(usd(item.price),366,y,90,12,false,ink,'right');
    text(usd(item.quantity*item.price),458,y,100,12,true,ink,'right');
    y+=h;rect(42,y-12,528,1,'#e6e6e6');
  }
  const rows=[['Merchandise',items.reduce((n,i)=>n+i.price*i.quantity,0)],['Shipping',customer.shippingCents||0]];
  if(options?.discount) rows.push(['Coupon',-options.discount]);
  rows.push(['Order total',order.total]);
  if(final)rows.push(['Earlier deposit',payment.amount]);
  rows.push(['This payment',amount]);
  if(y+rows.length*24+100>705)header();
  y+=10;
  for(const [name,value] of rows){
    text(name,238,y,180,12,name==='Order total',muted);text(usd(value),420,y,138,12,true,ink,'right');y+=24;
  }
  rect(225,y,345,40,'#fff0e7');
  text(balance?'Balance at pickup':'Balance due',238,y+12,178,14,true,accent);
  text(usd(balance),420,y+12,138,14,true,accent,'right');
  text(balance?'Your merchandise is reserved. Please wait for a confirmed appointment before traveling.':'Thank you for your order. Please keep this receipt for your records.',42,y+58,528,11,false,muted);
  doc.end();
  return result;
}
