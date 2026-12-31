export function manualMethods(shipping,billing,pickup=false){
  const domestic=shipping==='US'&&billing==='US';
  return [
    ...(domestic?[['APPLE_CASH','Apple Cash'],['CHIME','Chime'],['VENMO','Venmo']]:[]),
    ['BANK_TRANSFER','Bank Transfer'],['REVOLUT','Revolut'],
    ...(pickup?[['CASH','Cash at warehouse','Request a visit after ordering. Wait for staff approval, then pay the full amount in cash at the warehouse.']]:[])
  ];
}
