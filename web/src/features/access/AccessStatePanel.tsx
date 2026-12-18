import Link from "next/link";
import { button, CARD, chip } from "@/features/ui/design";

export type AccessStatePanelAction = { href: string; label: string };

/**
 * Phase 12C.1C: Ein ruhiger Zustand statt der englischen Standard-404.
 *
 * Sagt, was los ist, und bietet einen Weg weiter - sonst nichts. Keine Inhalte,
 * keine Namen, kein Grund, den die Person nicht ohnehin kennen darf.
 */
export function AccessStatePanel({
  eyebrow,
  title,
  body,
  actions,
  children,
}: {
  eyebrow?: string;
  title: string;
  body?: string;
  actions: AccessStatePanelAction[];
  children?: React.ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <section role="status" className={`${CARD} sm:p-8`}>
        {/* Der Zustand (z. B. "Nicht verfuegbar") ist eine Information und steht als Chip, nicht als gesperrtes Label. */}
        {eyebrow ? <span className={`${chip("neutral")} mb-3`}>{eyebrow}</span> : null}
        <h1 className="break-words text-title font-bold text-balance text-ink">{title}</h1>
        {body ? <p className="mt-3 max-w-2xl text-body text-muted">{body}</p> : null}
        {children}
        {actions.length > 0 ? (
          <div className="mt-6 flex flex-wrap gap-3">
            {actions.map((action, index) => (
              <Link key={action.href} href={action.href} className={button(index === 0 ? "primary" : "secondary")}>
                {action.label}
              </Link>
            ))}
          </div>
        ) : null}
      </section>
    </main>
  );
}
