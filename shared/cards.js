// The French pack. A card is a number: suit * 13 + rank, with rank 0 = two … 12 = ace.
export const CLUBS = 0; export const DIAMONDS = 1; export const SPADES = 2; export const HEARTS = 3;
export const J = 9; export const Q = 10; export const K = 11; export const A = 12; export const SEVEN = 5;
export const suitOf = (id) => Math.floor(id / 13); export const rankOf = (id) => id % 13;
export const cardId = (suit, rank) => suit * 13 + rank;
export const FULL = Array.from({ length: 52 }, (_, i) => i);
export const SHORT = FULL.filter((id) => ![6, 7, 8].includes(rankOf(id))); // no 8, 9 or 10
export const QUEEN_OF_SPADES = cardId(SPADES, Q); export const KING_OF_HEARTS = cardId(HEARTS, K); export const TWO_OF_CLUBS = cardId(CLUBS, 0);
export const NAMES = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export function shuffle(l, rng = Math.random) { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// Times in milliseconds. Tests shorten them.
export const TIMES = { dealMs: 2600, passMs: 45000, chooseMs: 45000, playMs: 25000, trickMs: 1500, scoresMs: 25000, thinkMs: 750, missesToAuto: 2 };
