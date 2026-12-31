// The first six available picks appear on the homepage. The next picks
// fill gaps when a lot sells out, is hidden or is excluded by a filter.
const picks = [
  'dcbc509f-6af6-42bd-8f7b-e889b423a7f5', // Nike Shoes Pallet (100 Pairs)
  'cmrkrcmfs0031l7ssdijiikrs', // LEGO Toys Pallet
  'fb34a745-1138-4c40-9618-74c6856db080', // DeWalt & Milwaukee Mixed Tools
  'cmrkr3nn10007l7ssbj4b9w3v', // Essential Hoodie Pallets
  'eed0440a-96f6-4546-872c-687bda916c1a', // Premium Large-Screen TV Pallet
  'cmrkr4fcr000gl7ssf8n81r6c', // YETI Rambler Drinkware
  '60965ba7-759f-49bb-be1f-ec1617928f00', // Pokémon Trading Card Pallet (50 Sealed Boxes)
  'a123b8af-c7bc-4c15-b54e-4822c31440b1', // Adidas Women’s Clothing Pallet (400 Pieces)
  '3f47303c-9bdc-4def-ba09-3ed22af1d01f', // Small Kitchen Appliance Pallet
  '2fe61f46-1769-42b4-b3e1-cec6abc06c7d', // Crocs Pallets
  'c5065682-3f4d-4598-9c94-b9e1c17bfc3f', // Mixed Makeup Pallet
  '71a29895-6b75-41a7-812d-39e17555ae18', // Hot Wheels Pallet (250+ Pieces)
  'dc4e12e5-7a13-4bb2-abfb-05803947f52d', // Nike Clothing (300 Pieces)
  'cmrksls5l000ml79kdvw400dn', // Olaplex Shampoo Pallets
  'cmrkr6lkg0014l7ssizffaour', // Veja Shoe Pallets
  '5e968bf2-48e0-45d8-b315-bd1f9e70a183', // Labubu Mystery Figure Pallet (200 Pieces)
  'cmrkr6b6y0011l7ssn7o2k5hf', // Fragrance Pallet (1,000 Pieces)
  'd9b41853-2424-4592-b5c1-82c487dee434', // Carhartt Clothing Pallet (400 Pieces)
];
const rank = new Map(picks.map((id, i) => [id, i]));

export function featuredOrder(a, b) {
  return Number(b.inventory > 0) - Number(a.inventory > 0)
    || (rank.get(a.id) ?? picks.length) - (rank.get(b.id) ?? picks.length)
    || Number(b.images[0]?.startsWith('/uploads/')) - Number(a.images[0]?.startsWith('/uploads/'))
    || b.created.localeCompare(a.created)
    || a.id.localeCompare(b.id);
}
