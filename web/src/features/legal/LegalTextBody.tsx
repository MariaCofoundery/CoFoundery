import Link from "next/link";
import { parseLegal, type LegalInline } from "@/features/legal/legalMarkup";

function Inline({ items }: { items: LegalInline[] }) {
  return (
    <>
      {items.map((item, index) => {
        if (item.kind === "break") return <br key={index} />;
        if (item.kind === "strong") return <strong key={index} className="font-semibold text-ink">{item.text}</strong>;
        if (item.kind === "em") return <em key={index}>{item.text}</em>;
        if (item.kind === "link") {
          return item.href.startsWith("/") ? (
            <Link key={index} href={item.href} className="text-action-ink underline underline-offset-2">{item.text}</Link>
          ) : (
            <a key={index} href={item.href} rel="noopener noreferrer" className="text-action-ink underline underline-offset-2">{item.text}</a>
          );
        }
        return <span key={index}>{item.text}</span>;
      })}
    </>
  );
}

const HEADING = { 2: "mt-10 text-title font-bold text-ink", 3: "mt-7 text-heading font-semibold text-ink", 4: "mt-5 text-body font-semibold text-ink" } as const;

/**
 * Ein Rechtstext aus der Datenbank, gebaut aus Daten (React-Elemente), nie aus HTML-Text. Interne Notizen ("%% ")
 * erscheinen nur mit noteLabel - das gibt allein die Admin-Vorschau mit.
 */
export function LegalTextBody({ body, noteLabel }: { body: string; noteLabel?: string }) {
  return (
    <div className="text-body leading-7 text-ink-soft">
      {parseLegal(body, { notes: Boolean(noteLabel) }).map((block, index) => {
        if (block.kind === "note") {
          return (
            <div key={index} data-legal-note className="my-3 rounded-control border border-dashed border-line bg-page px-3 py-2 text-small leading-6 text-muted">
              <p className="font-semibold text-ink-soft">{noteLabel}</p>
              {block.lines.map((line, i) => <p key={i}>{line}</p>)}
            </div>
          );
        }
        if (block.kind === "heading") {
          const Tag = `h${block.level}` as "h2" | "h3" | "h4";
          return <Tag key={index} className={`${HEADING[block.level]} first:mt-0`}><Inline items={block.inline} /></Tag>;
        }
        if (block.kind === "bullets") return <ul key={index} className="my-3 list-disc space-y-1.5 pl-6">{block.items.map((item, i) => <li key={i}><Inline items={item} /></li>)}</ul>;
        if (block.kind === "numbered") return <ol key={index} start={block.start} className="my-3 list-decimal space-y-1.5 pl-6">{block.items.map((item, i) => <li key={i}><Inline items={item} /></li>)}</ol>;
        return <p key={index} className="my-3 first:mt-0"><Inline items={block.inline} /></p>;
      })}
    </div>
  );
}
