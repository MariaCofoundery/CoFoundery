import Link from "next/link";
import type { AppLocale } from "@/i18n/config";
import { reportText } from "@/features/reporting/workstyle/display";
import "@/features/teams/teamDepthNav.css";

export type TeamDepth = "short" | "topic" | "full" | "clarify";

/**
 * Stufen-Leiste (07.12.2026, Variante A der Skizze https://claude.ai/artifact/AbCsjVotSzEVRM4Eta6stt): zeigt, wie ausführlich man gerade liest,
 * und führt zu dem, was es schon gibt - Kurz (Übersicht), Je Thema (Reiter, Einstieg Zusammenspiel), Ausführlich (Langbericht), Klären (Klärblatt).
 * Steht auf der Übersicht, im ausführlichen Bericht und im Klärblatt; auf den Reitern sind die Reiter selbst die Stufe "Je Thema".

 * `hrefs` (09.12.2026): die Begleitung hat dieselben vier Stufen mit Adressen in ihrem Team-Arbeitsplatz (/advisor/teams/…); ohne `hrefs` gelten die Adressen des Teams.
 * Am Handy zwei Spalten statt Wischen, damit nichts abgeschnitten wird. Im Druck ausgeblendet. Rein darstellend.
 */
export function TeamDepthNav({ teamId, current, locale = "de", hrefs }: { teamId: string; current: TeamDepth; locale?: AppLocale; hrefs?: Partial<Record<TeamDepth, string>> }) {
  const r = (de: string, en: string) => reportText(locale, de, en);
  const base = `/teams/${encodeURIComponent(teamId)}`;
  const steps: { key: TeamDepth; href: string; title: string; text: string; bars: number }[] = [
    { key: "short", href: hrefs?.short ?? base, title: r("Kurz", "Short"), text: r("Ein Bildschirm, als Karten oder nebeneinander", "One screen, as cards or side by side"), bars: 1 },
    { key: "topic", href: hrefs?.topic ?? `${base}/workstyle`, title: r("Je Thema", "By topic"), text: r("Spuren, Beispiele, Fragen fürs Gespräch", "Tracks, examples, questions to talk about"), bars: 2 },
    { key: "full", href: hrefs?.full ?? `${base}/langbericht`, title: r("Ausführlich", "In full"), text: r("Alles am Stück, zum Lesen, Drucken, als PDF", "Everything in one go, to read, print or save as PDF"), bars: 3 },
    { key: "clarify", href: hrefs?.clarify ?? `${base}/klaeren`, title: r("Klären", "Clarify"), text: r("Was ihr vor dem Gründen festlegt", "What to settle before you found"), bars: 0 },
  ];
  return (
    <nav aria-label={r("Wie ausführlich", "How detailed")}>
      <ul className="tdn">
        {steps.map((step) => (
          <li key={step.key}>
            <Link href={step.href} aria-current={step.key === current ? "page" : undefined} data-team-depth={step.key}>
              <span className="tdn-t">
                {step.bars > 0 ? (
                  <span className="tdn-ico" aria-hidden="true">
                    {[1, 2, 3].map((n) => (
                      <i key={n} className={n <= step.bars ? "on" : undefined} />
                    ))}
                  </span>
                ) : (
                  <span className="tdn-ico tdn-check" aria-hidden="true">
                    <i />
                  </span>
                )}
                {step.title}
              </span>
              <span className="tdn-d">{step.text}</span>
              {step.key === current ? <span className="tdn-here">{r("Du bist hier", "You are here")}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
