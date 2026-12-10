import { parseCvMarkdown, type Inline } from "../lib/cvPreview";

function Parts({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((p, i) => (p.bold ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>))}
    </>
  );
}

export function CvPreview({ markdown }: { markdown: string }) {
  return (
    <div className="mt-3 space-y-1 text-sm text-on-surface">
      {parseCvMarkdown(markdown).map((b, i) => {
        switch (b.kind) {
          case "h1":
            return <h3 key={i} className="text-xl font-bold"><Parts parts={b.parts} /></h3>;
          case "h2":
            return <h3 key={i} className="mt-4 border-b border-line pb-1 text-sm font-bold uppercase tracking-wide"><Parts parts={b.parts} /></h3>;
          case "h3":
            return <h4 key={i} className="mt-2 font-semibold"><Parts parts={b.parts} /></h4>;
          case "li":
            return <p key={i} className="pl-4">• <Parts parts={b.parts} /></p>;
          default:
            return <p key={i}><Parts parts={b.parts} /></p>;
        }
      })}
    </div>
  );
}
