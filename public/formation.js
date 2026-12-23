// Shared by the battle engine, the bot and the deck preview. A formation
// describes compatibility only. Stone, intruders and merged seats are live state.
const formations = [[0, 4, 8], [1, 5], [2, 6], [3, 7]]
const sisters = [60, 61, 68]
export function canStack(a, b, hex = []) {
  return a === b || formations.some((group) => group.includes(a) && group.includes(b)) ||
    (hex.includes(30) && sisters.includes(a) && sisters.includes(b))
}

export const clearance = [12, 16, 18, 29, 30, 48, 51, 66, 80, 84, 88, 98]
export const chargeSources = [15, 20, 22, 24]
export const chargeUsers = [16, 17, 21, 23]
