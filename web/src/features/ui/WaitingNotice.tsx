import Link from "next/link";
import type { ReactNode } from "react";

/**
 * "Wartet noch" - ein Bauteil für alle Stellen, an denen ein gemeinsamer Bericht erst erscheint, wenn alle so weit sind
 * (Durchsicht 30.11.2026: vorher drei verschiedene Muster, eines klang wie ein Fehler).
 *
 * Aufbau immer gleich: Titel, ein Satz, optional "Dein Teil: …", optional EIN gefüllter Hauptknopf, darunter optional etwas Zusätzliches
 * (z. B. der Hinweis auf den Beispielbericht). Kein Fehlerton: "Gerade nicht verfügbar" bleibt echten Fehlern vorbehalten.
 */
export function WaitingNotice({
  id,
  title,
  text,
  yourPart,
  yourPartLabel,
  action,
  children,
}: {
  id: string;
  title: string;
  text: string;
  /** Der eigene Stand in Worten, z. B. "Du hast abgegeben." */
  yourPart?: string | null;
  yourPartLabel?: string;
  action?: { href: string; label: string } | null;
  children?: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="rounded-3xl border border-[#e4e2f0] bg-white p-5 sm:p-6" data-waiting-notice>
      <h2 id={id} className="text-xl font-semibold leading-tight text-[#0b1f3a]">{title}</h2>
      <p className="mt-2 max-w-2xl text-[15px] leading-7 text-slate-700">{text}</p>
      {yourPart ? (
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {yourPartLabel ? <b className="font-semibold text-slate-800">{yourPartLabel}</b> : null}
          {yourPart}
        </p>
      ) : null}
      {action ? (
        <Link
          href={action.href}
          className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[linear-gradient(120deg,#6d49e0,#0a80b8)] px-5 text-[15px] font-semibold text-white hover:opacity-90"
        >
          {action.label}
        </Link>
      ) : null}
      {children ? <div className="mt-5">{children}</div> : null}
    </section>
  );
}
