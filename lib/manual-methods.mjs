export function manualMethods(shipping,billing){
  const domestic=shipping==='US'&&billing==='US';
  return [
    ...(domestic?[['APPLE_CASH','Apple Cash'],['CHIME','Chime'],['VENMO','Venmo']]:[]),
    ['BANK_TRANSFER','Bank Transfer'],['REVOLUT','Revolut'],
  ];
}
