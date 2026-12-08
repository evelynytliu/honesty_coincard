// Shared helpers for every year's order page.

export function getPricePerUnit(tiers, totalQty) {
  const tier = tiers.find(t => totalQty >= t.min);
  return tier ? tier.price : tiers[tiers.length - 1].price;
}

// Limits a Supabase query to one year's ordering season.
// All years share the cny_card_orders table, so the season's
// created_at range is what keeps each year's orders apart.
export function inSeason(query, season) {
  let q = query;
  if (season.from) q = q.gte('created_at', season.from);
  if (season.to) q = q.lt('created_at', season.to);
  return q;
}

export function isInSeason(createdAt, season) {
  const t = new Date(createdAt).getTime();
  if (season.from && t < new Date(season.from).getTime()) return false;
  if (season.to && t >= new Date(season.to).getTime()) return false;
  return true;
}
