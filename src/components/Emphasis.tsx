/** Render `text` with every occurrence of `word` in bold (case-insensitive, whole word). */
export function Emphasis({ text, word }: { text: string; word: string }) {
  const parts = text.split(new RegExp(`(\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b)`, 'i'));
  return (
    <>
      {parts.map((p, i) => (p.toLowerCase() === word.toLowerCase() ? <strong key={i}>{p}</strong> : <span key={i}>{p}</span>))}
    </>
  );
}
