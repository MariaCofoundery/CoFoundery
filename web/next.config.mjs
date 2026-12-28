import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig = {
  async redirects() {
    // The Network area became Connect. Beta members still hold /network
    // bookmarks, and magic links already sent carry next=/network/...
    // Temporary on purpose: nothing was ever indexed under /network, and a 308
    // would stick in browser caches long after these paths stop mattering.
    return [
      { source: "/network", destination: "/connect", permanent: false },
      // Fruehere statische Beispielseite (sprach von "Kompatibilitaet"); alte Links landen auf der Startseite.
      { source: "/beispiel-auswertung", destination: "/", permanent: false },
      // Frueherer Paarvergleich ("Testfassung", nirgends verlinkt); der heutige Vorhaben-Vergleich liegt im Team.
      { source: "/founder-alignment/vergleich/:partnerId", destination: "/connections", permanent: false },
      { source: "/network/:path*", destination: "/connect/:path*", permanent: false },
      // Die Seite fuer Programme hiess bis 28.12.2026 /fuer-advisor (oeffentlich, in der Sitemap). Dauerhaft umgezogen.
      { source: "/fuer-advisor", destination: "/fuer-programme", permanent: true },
      // Blog-Kategorie "Struktur und Fuehrung" heisst seit 20270716120000 "Entscheiden und Fuehren".
      { source: "/blog/kategorie/struktur-und-fuehrung", destination: "/blog/kategorie/entscheiden-und-fuehren", permanent: true },
      // Workshop Nr. 30 ist im Portfolio 2027 in "Preisgespraech ohne Entschuldigung" aufgegangen (20270712120000).
      { source: "/psychologie-des-gruendens/wie-viel-rabatt-kostet-dich-die-angst-vor-einem-nein", destination: "/psychologie-des-gruendens/preisgespraech-ohne-entschuldigung", permanent: true },
      // Altlasten entfernt am 28.12.2026 (Maria: "alles alt, kann weg"). Gespeicherte Links landen auf dem heutigen Gegenstueck.
      { source: "/me/base/:path*", destination: "/me/profile", permanent: false },
      { source: "/me/values/:path*", destination: "/me/profile", permanent: false },
      { source: "/me/report", destination: "/me/profile", permanent: false },
      { source: "/report/:path*", destination: "/me/profile", permanent: false },
      { source: "/founder-alignment/profil/:path*", destination: "/me/profile/workstyle", permanent: false },
      { source: "/founder-alignment/pilot/:path*", destination: "/align", permanent: false },
      { source: "/founder-alignment/versionen", destination: "/align", permanent: false },
      { source: "/founder-alignment/workbook/:path*", destination: "/align", permanent: false },
      { source: "/founder-alignment/prepare-conversation", destination: "/align", permanent: false },
      { source: "/founder-alignment/suche", destination: "/discovery/suche", permanent: false },
      { source: "/founder-alignment/vorhaben/antworten", destination: "/founder-alignment/vorhaben/beta", permanent: false },
      { source: "/founder-alignment/vorhaben/bestaetigen", destination: "/founder-alignment/vorhaben/beta", permanent: false },
      { source: "/matching/:path*", destination: "/connections", permanent: false },
      { source: "/workspaces/:path*", destination: "/connections", permanent: false },
      { source: "/advisor/report", destination: "/advisor/begleitung", permanent: false },
      { source: "/advisor/snapshot", destination: "/advisor/begleitung", permanent: false },
      // Fruehere Paar-Begleitung (seit 28.12.2026 entfernt): Sitzungsblatt, Advisor-Einladung, Paar-Einladung durch Advisor.
      { source: "/advisor/session/:path*", destination: "/advisor/begleitung", permanent: false },
      { source: "/advisor/invite/:path*", destination: "/advisor/dashboard", permanent: false },
      { source: "/team-invite/:path*", destination: "/dashboard", permanent: false },
      // Alte Einladungs- und Sitzungslinks gingen schon vorher in den Einladungsweg; nur echte IDs, nie /invite/new usw.
      { source: "/invite/:sessionId([0-9a-fA-F-]{36})/:path*", destination: "/join/start?invitationId=:sessionId", permanent: false },
      { source: "/session/:sessionId([0-9a-fA-F-]{36})/:path*", destination: "/join/start?invitationId=:sessionId", permanent: false },
    ];
  },
};

export default withNextIntl(nextConfig);
