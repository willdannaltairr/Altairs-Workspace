/**
 * Pemilihan kutipan untuk halaman login.
 *
 * Sengaja dipisah dari komponen: `Date.now()` adalah efek samping, dan
 * memanggilnya langsung di badan komponen melanggar aturan purity React.
 * Di sini ia hanya dipakai oleh Server Component yang dirender per permintaan.
 */
export type LoginQuote = { text: string; author: string };

const LOGIN_QUOTES: LoginQuote[] = [
  {
    text: "Waste no more time arguing what a good man should be. Be one.",
    author: "Marcus Aurelius",
  },
  {
    text: "First say to yourself what you would be; and then do what you have to do.",
    author: "Epictetus",
  },
  {
    text: "Discipline equals freedom.",
    author: "Jocko Willink",
  },
  {
    text: "We are what we repeatedly do. Excellence, then, is not an act, but a habit.",
    author: "Aristotle",
  },
  {
    text: "You do not rise to the level of your goals. You fall to the level of your systems.",
    author: "James Clear",
  },
  {
    text: "The impediment to action advances action. What stands in the way becomes the way.",
    author: "Marcus Aurelius",
  },
];

export function quoteForToday(now: Date = new Date()): LoginQuote {
  const days = Math.floor(now.getTime() / 86_400_000);
  return LOGIN_QUOTES[Math.abs(days) % LOGIN_QUOTES.length];
}
