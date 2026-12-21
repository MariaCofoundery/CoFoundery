import type { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getExpertDirectory, getExpertsDoorOpen } from "@/features/experts/requestData";
import { activeTopics } from "@/features/experts/requestModel";
import { CARD } from "@/features/ui/design";

/**
 * Die Frage der Tuer Fachleute auf der Startseite (Bauplan: "auf der Startseite und unter Unterstuetzung").
 * Erscheint erst, wenn das Tor offen ist, und nur mit besetzten Themenfeldern. Jedes Feld fuehrt zur Frage mit
 * vorgewaehltem Thema - die Vorschlaege entstehen erst dort, mit Absicht.
 */
export async function SupportQuestionCard({ client }: { client: SupabaseClient }) {
  if (!(await getExpertsDoorOpen(client))) return null;
  const [directory, t, tTopics] = await Promise.all([getExpertDirectory(client), getTranslations("advisor.support"), getTranslations("advisor.offer.topics")]);
  const topics = activeTopics(directory);
  if (topics.length === 0) return null;
  return (
    <section aria-labelledby="support-question" className={CARD}>
      <h2 id="support-question" className="text-heading font-semibold text-ink">
        {t("question")}
      </h2>
      <p className="mt-1 text-body text-muted">{t("startText")}</p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {topics.map((topic) => (
          <li key={topic}>
            <Link
              href={`/unterstuetzung?thema=${topic}`}
              className="inline-flex min-h-10 items-center rounded-full border border-line-strong bg-surface px-3.5 text-small font-medium text-ink-soft hover:border-action hover:text-action-ink"
            >
              {tTopics(topic)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
