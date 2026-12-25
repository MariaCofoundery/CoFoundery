"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * Live-Vorschau im Profil-Editor (Etappe B): der Kopf des Profils so, wie Gruendende ihn sehen - Foto, Name,
 * Titelzeile, Satz, Themenfelder. Liest nur das Formular auf derselben Seite mit, speichert nichts und schickt
 * nichts ab. Das Foto kommt fertig vom Server (Freigabe fuer Mitglieder), hier gibt es kein zweites.
 */
export function ExpertStoryPreview({
  formId,
  avatar,
  name,
  initial,
  topicLabels,
  labels,
}: {
  formId: string;
  avatar: ReactNode;
  name: string;
  initial: { headline: string; intro: string; topics: string[] };
  topicLabels: Record<string, string>;
  labels: { emptyHeadline: string; emptyIntro: string };
}) {
  const [state, setState] = useState(initial);

  useEffect(() => {
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement)) return;
    const read = () => {
      const data = new FormData(form);
      const value = (key: string) => {
        const entry = data.get(key);
        return typeof entry === "string" ? entry.trim() : "";
      };
      setState({
        headline: value("headline"),
        intro: value("intro"),
        topics: data.getAll("topics").filter((entry): entry is string => typeof entry === "string"),
      });
    };
    form.addEventListener("input", read);
    form.addEventListener("change", read);
    return () => {
      form.removeEventListener("input", read);
      form.removeEventListener("change", read);
    };
  }, [formId]);

  return (
    <div className="brand-panel rounded-panel p-5" data-expert-story-preview aria-live="polite">
      <div className="flex items-center gap-3">
        {avatar}
        <div className="min-w-0">
          <p className="truncate text-heading font-bold text-white">{name}</p>
          <p className={`mt-0.5 text-small ${state.headline ? "text-night-text" : "text-night-label italic"}`}>
            {state.headline || labels.emptyHeadline}
          </p>
        </div>
      </div>
      <p className={`mt-4 text-body ${state.intro ? "text-white/90" : "text-night-label italic"}`}>{state.intro || labels.emptyIntro}</p>
      {state.topics.length ? (
        <ul className="mt-4 flex flex-wrap gap-2">
          {state.topics.map((topic) => (
            <li key={topic} className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 text-micro font-semibold text-white">
              {topicLabels[topic] ?? topic}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
