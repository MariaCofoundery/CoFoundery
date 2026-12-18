import { getTranslations } from "next-intl/server";
import { contactHref } from "@/features/advisor/contactLink";
import type { ProgramPerson } from "@/features/advisor/orgPeopleData";

/**
 * "Wer ist wer" fuer die Startups (06.11.2026): die Menschen der Organisation, die ihre Karte fuer die Startups im
 * Programm freigegeben haben - mit dem Kontakt, den sie selbst angegeben haben. Nichts weiter.
 */
export async function ProgramPeople({ people }: { people: ProgramPerson[] }) {
  const t = await getTranslations("advisor.people");
  if (people.length === 0) return null;
  const orgs = [...new Map(people.map((person) => [person.orgId, person.orgName])).entries()];
  return (
    <section aria-labelledby="program-people-title" className="mt-6 rounded-card border border-line bg-surface p-5 sm:p-6">
      <h2 id="program-people-title" className="font-sans text-[24px] font-semibold text-ink">{t("startupTitle")}</h2>
      <p className="mt-1 max-w-2xl text-body text-ink-soft">{t("startupText")}</p>
      {orgs.map(([orgId, orgName]) => (
        <div key={orgId} className="mt-4">
          {orgs.length > 1 ? <h3 className="text-small font-bold text-ink">{orgName}</h3> : null}
          <ul className="mt-2 grid gap-3 sm:grid-cols-2">
            {people.filter((person) => person.orgId === orgId).map((person) => {
              const name = person.displayName || t("unnamed");
              const href = person.contact ? contactHref(person.contact) : null;
              return (
                <li key={`${person.programId}-${person.userId}`} className="flex gap-3 rounded-card border border-line p-4">
                  <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-violet-100 text-lead font-bold text-violet-900">{name.slice(0, 1).toUpperCase()}</span>
                  <div className="min-w-0">
                    <p className="text-body font-semibold text-ink">{name}</p>
                    <p className="text-small text-muted">{[t(person.role === "owner" ? "roleOwner" : person.role === "coordinator" ? "roleCoordinator" : "roleAdvisor"), person.teamRole].filter(Boolean).join(" · ")}</p>
                    {person.headline ? <p className="mt-1 text-body font-medium text-ink">{person.headline}</p> : null}
                    {person.about ? <p className="mt-1 whitespace-pre-line text-body leading-6 text-ink-soft">{person.about}</p> : null}
                    {person.contact ? (
                      <p className="mt-2 text-body">
                        {href ? <a href={href} rel="noopener noreferrer" className="font-semibold text-action-ink underline underline-offset-4">{person.contact}</a> : <span className="font-semibold text-ink">{person.contact}</span>}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
