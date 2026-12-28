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
    ];
  },
};

export default withNextIntl(nextConfig);
