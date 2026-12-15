/**
 * A sentence with one ___ gap. The gap and the punctuation right after it are
 * kept on one line, so "some ____?" never wraps before the question mark.
 */
export function BlankSentence({ text, fill }: { text: string; fill?: string | null }) {
  const [before = '', after = ''] = text.split('___');
  const punct = /^[.,?!:;]+/.exec(after)?.[0] ?? '';
  return (
    <p className="prompt-sentence" lang="en-GB" data-testid="blank-sentence">
      {before}
      <span className="blank-group">
        <span className="blank">
          {fill ?? <span aria-hidden="true">____</span>}
          {!fill && <span className="sr-only">blank</span>}
        </span>
        {punct}
      </span>
      {after.slice(punct.length)}
    </p>
  );
}
