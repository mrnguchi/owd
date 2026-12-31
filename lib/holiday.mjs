import { DateTime } from 'luxon';

const seasonEnds = DateTime.fromISO(process.env.HOLIDAY_END_DATE || '2027-01-06', { zone:'America/Los_Angeles' }).endOf('day').toMillis();
const gifts = /\b(?:toys?|dolls?|dinosaur|lego|pok[eé]mon|hot wheels|labubu|funko pop|(?:sports?|trading) cards?|video games?|nintendo|game console|ps5|playstation|airpods|perfumes?|fragrance|cologne|watches|watch|jewelry|handbags?|wallets?|sunglasses|makeup|cosmetics|sephora|yeti|stanley tumblers|christmas ornaments?)\b/i;

// Apply only to base catalog prices. Saved orders are already priced.
export function holidayPrice(item, now=Date.now()) {
  if (!item || item.regularPrice || !item.price || !item.inventory || !(now<=seasonEnds) || !gifts.test(item.title)) return item;
  return {...item,regularPrice:item.price,price:Math.round(item.price*85/100)};
}

export function holidaySavings(lines) {
  return lines.reduce((sum,{regularPrice,price,quantity})=>sum+((regularPrice??price)-price)*quantity,0);
}
