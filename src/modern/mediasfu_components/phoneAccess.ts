/**
 * A room with phone access has up to 5 places. So a larger room is asked for without it, unless the developer named it.
 * For up to 5 people nothing is sent, and the account's own setting counts.
 */
export const phoneAccess = (capacity: number, wanted?: boolean): { supportSIP?: boolean } => {
  if (wanted !== undefined) return { supportSIP: wanted };
  return capacity > 5 ? { supportSIP: false } : {};
};
