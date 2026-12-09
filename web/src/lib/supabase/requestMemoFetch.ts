/**
 * Ein Zwischenspeicher fuer IDENTISCHE Lese-Anfragen an Supabase - fuer die Dauer EINES Seitenaufbaus (07.12.2026).
 *
 * WARUM: Ein Seitenaufbau schickt 25 bis 64 Anfragen an Supabase, viele doppelt: das Layout liest Profil und Mitglieder, die Seite liest sie
 * noch einmal, eine Funktion wird allein auf der Teamseite sechsmal aufgerufen. Auf dem Live-Server kostet jede Anfrage einen Netzwerkweg.
 * Gemessen (lokal, mit kuenstlicher Wartezeit je Anfrage): Eine Seite waechst mit jeder Millisekunde Wartezeit um das 9- bis 33-fache.
 *
 * WAS ER TUT: Dieselbe Anfrage (Methode, Adresse, Inhalt, Kopfzeilen inklusive Anmeldung) wird im selben Seitenaufbau nur EINMAL gestellt;
 * alle weiteren, auch gleichzeitige, bekommen eine Kopie derselben Antwort.
 *
 * WAS ER NIE TUT (deshalb ist das sicher):
 *   - Er speichert nur LESEN: GET und HEAD, und Aufrufe von Datenbank-Funktionen mit lesendem Namen (get_, count_, is_, has_, can_, list_, load_,
 *     read_), ausser den wenigen, die nicht als reine Lese-Funktion deklariert sind (`NOT_READ_ONLY_RPCS`; ein Datenbanktest haelt die Liste aktuell).
 *   - JEDE andere Anfrage (Schreiben, unbekannte Funktion, Anmelden, Abmelden) leert den Speicher - vorher und nachher. Wer gelesen, geschrieben
 *     und wieder gelesen hat, bekommt den neuen Stand.
 *   - Er laeuft nur, wenn eine SEITE gebaut wird (der Browser fragt HTML oder RSC; nicht in Server-Aktionen, nicht bei Programmierschnittstellen)
 *     und nie ueber Anfragen oder Personen hinweg: Der Speicher gehoert zu genau einer Anfrage (React `cache`), und die Anmeldung steckt im
 *     Schluessel. Auch wo eine Anmelde-Weiterleitung als „Seite“ gilt, schuetzt das Leeren beim Schreiben (Anmelden ist ein POST).
 *   - Anfragen mit eigenem Abbruchsignal oder nicht-textlichem Inhalt gehen immer direkt durch.
 */
export const READ_RPC_PATTERN = /^\/rest\/v1\/rpc\/(?:get|count|is|has|can|list|load|read)_[a-z0-9_]+$/;

/**
 * Funktionen mit lesendem Namen, die in der Datenbank NICHT als reine Lese-Funktion (stable) deklariert sind und deshalb nie gespeichert werden.
 * Der pgTAP-Test `read_rpcs_are_stable.sql` schlaegt an, wenn eine neue hinzukommt - dann wird hier bewusst entschieden.
 */
export const NOT_READ_ONLY_RPCS: ReadonlySet<string> = new Set([
  "get_collaboration_prompt_reveal",
  "get_founder_in_the_wild_prompt_reveal",
  "get_my_workstyle_pretest",
  "get_my_workstyle_pretest_version",
  "get_network_problem_confirmations",
  "get_outcome_catalog",
  "get_pending_announcement",
  "get_program_entry_steps",
  "get_program_outcomes",
  "get_team_program_code_options",
  "get_team_program_code_summary",
  "get_workstyle_research_dataset",
  "get_workstyle_research_dataset_version",
  "get_workstyle_team_inputs",
]);

export type MemoStore = Map<string, Promise<Response>>;

export type MemoizingFetchOptions = {
  inner: typeof fetch;
  /** Der Speicher dieser Anfrage; `null`, wenn es keinen gibt (dann geht alles direkt durch). */
  getStore: () => MemoStore | null;
  /** Wird hier bei jedem Aufruf gefragt: laeuft gerade der Aufbau einer Seite? */
  isPageRender: () => Promise<boolean>;
};

/** Ist diese Anfrage reines Lesen, das sich fuer die Dauer eines Seitenaufbaus wiederverwenden laesst? */
export function isMemoizableRead(method: string, url: URL): boolean {
  if (method === "GET" || method === "HEAD") return true;
  if (method !== "POST" || !READ_RPC_PATTERN.test(url.pathname)) return false;
  const name = url.pathname.slice("/rest/v1/rpc/".length);
  return !NOT_READ_ONLY_RPCS.has(name);
}

function keyOf(method: string, url: URL, headers: Headers, body: string): string {
  const pairs = [...headers.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `${method} ${url.href}\n${JSON.stringify(pairs)}\n${body}`;
}

export function createMemoizingFetch({ inner, getStore, isPageRender }: MemoizingFetchOptions): typeof fetch {
  return async (input, init) => {
    // Nur die gewohnte Form (Adresse als Text oder URL, Optionen als Objekt) wird erkannt - alles andere geht direkt durch.
    if (typeof input !== "string" && !(input instanceof URL)) return inner(input, init);
    const store = getStore();
    if (!store || init?.signal || (init?.body != null && typeof init.body !== "string")) return inner(input, init);

    const url = new URL(typeof input === "string" ? input : input.href);
    const method = (init?.method ?? "GET").toUpperCase();
    if (!(await isPageRender())) return inner(input, init);

    if (!isMemoizableRead(method, url)) {
      // Schreiben oder Unbekanntes: der alte Stand gilt nicht mehr - vorher und nachher.
      store.clear();
      try {
        return await inner(input, init);
      } finally {
        store.clear();
      }
    }

    const key = keyOf(method, url, new Headers(init?.headers), typeof init?.body === "string" ? init.body : "");
    let pending = store.get(key);
    if (!pending) {
      pending = inner(input, init);
      store.set(key, pending);
      // Eine gescheiterte Anfrage bleibt nicht im Speicher haengen.
      pending.catch(() => {
        if (store.get(key) === pending) store.delete(key);
      });
    }
    return (await pending).clone();
  };
}
