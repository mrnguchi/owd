// ISO country codes served by standard freight or export coordination.
const destinations=new Set(('US AU CH '+
  'AD AL AT AX BA BE BG BY CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SJ SK SM UA VA').split(' '));
export function canShip(code){return destinations.has(code)}

