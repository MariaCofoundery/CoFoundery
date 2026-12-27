import localFont from "next/font/local";

// Instrument Serif (SIL Open Font License 1.1, aus @fontsource/instrument-serif 6.0.0, Lizenz liegt daneben):
// der kursive Akzent der oeffentlichen Seiten. Lokal ausgeliefert, kein Schriftendienst zur Laufzeit.
export const instrumentSerif = localFont({
  src: [
    { path: "../../app/fonts/instrument-serif-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../app/fonts/instrument-serif-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-instrument",
  display: "swap",
});
