export function isProductChromePath(pathname: string) {
  if (!pathname) return false;
  if (pathname.startsWith("/debug")) return false;
  if (pathname === "/login") return false;
  // /start steht seit 18.12.2026 im Markenrahmen der Eingangsseiten (EntryFrame) - ohne Kopfleiste, wie /login.
  if (pathname === "/start") return false;
  if (pathname.startsWith("/connect/p/") || pathname.startsWith("/connect/l/")) return false;

  return (
    pathname === "/dashboard" ||
    pathname === "/team-intake" || pathname.startsWith("/team-intake/") ||
    pathname === "/account" ||
    pathname === "/admin" ||
    pathname === "/admin/moderation" ||
    pathname === "/admin/highlights" ||
    pathname === "/admin/herkunft" ||
    pathname === "/admin/friction-check" ||
    pathname === "/admin/aufnahme" ||
    pathname === "/admin/pakete" ||
    pathname === "/admin/buchungen" ||
    pathname === "/admin/vereinbarungen" ||
    pathname === "/admin/rechtstexte" ||
    pathname === "/admin/events" ||
    pathname === "/admin/empfehlungen" ||
    // Event-Kalender (20270323120000): Liste und "Event vorschlagen".
    pathname === "/einladungen" ||
    pathname === "/events" ||
    pathname.startsWith("/events/") ||
    // Praefix, nicht exakt: /profile hat Unterseiten (der Vergleich), und die
    // gehoeren genauso in die Produkt-Navigation.
    pathname === "/profile" ||
    pathname.startsWith("/profile/") ||
    // Praefix seit 19.09.2026: Jeder Begriff hat eine eigene Seite
    // (/founder-library/<slug>), und die fiel mit dem exakten Vergleich aus der
    // Produkt-Navigation heraus. Sie oeffnet ueblicherweise in einem zweiten
    // Fenster - aber es ist ein zweites Fenster DIESER Anwendung, in dem man
    // weiterarbeiten kann. Eine Seite ohne Leiste waere dort eine Sackgasse.
    pathname.startsWith("/founder-library") ||
    // Die Fragebogen-Bibliothek (Align).
    pathname === "/fragebogen" ||
    pathname.startsWith("/fragebogen/") ||
    pathname === "/connections" ||
    // Nachrichten der Moderation an die Person (Etappe 2, Schritt 2). Gesperrte Konten leitet der Seitenaufbau
    // von hier nach /gesperrt, wo dieselben Nachrichten stehen.
    pathname === "/moderation" ||
    // Melden: von jeder Nachricht, jeder Teamraum-Nachricht und jedem Profil aus.
    pathname === "/melden" ||
    // Profile der Fachleute (Etappe 2, Schritt 3), nur fuer Angemeldete.
    pathname.startsWith("/fachleute/") ||
    pathname === "/unterstuetzung" ||
    pathname.startsWith("/unterstuetzung/") ||
    // Align: die Uebersicht ueber Ich, Wir und Unser Vorhaben.
    pathname === "/align" ||
    // Die Beispielberichte (erfundene Personen) liegen unter /align/beispiel.
    pathname.startsWith("/align/beispiel/") ||
    // Das Postfach ist ein Querschnitt, kein Bereich - es traegt Gespraeche
    // aus Connect UND aus Find.
    pathname === "/messages" ||
    pathname.startsWith("/messages/") ||
    pathname.startsWith("/advisor/") ||
    pathname.startsWith("/discovery") ||
    pathname.startsWith("/connect") ||
    pathname.startsWith("/me/") ||
    pathname.startsWith("/report/") ||
    pathname.startsWith("/founder-alignment/") ||
    pathname.startsWith("/teams/") ||
    pathname === "/programm" ||
    pathname.startsWith("/programm/") ||
    pathname === "/invite/new"
  );
}
