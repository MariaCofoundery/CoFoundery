import localFont from "next/font/local";

// Die oeffentliche Startseite hat ihr eigenes Erscheinungsbild (landing.module.css) mit Spectral,
// Unbounded und Inter. Das Tool selbst steht seit dem Designbefund vom 18.12.2026 in Schibsted Grotesk;
// die Startseite folgt als eigenes Paket. Bis dahin laedt nur diese Gruppe die drei alten Schriften -
// lokal, ohne Schriftendienst.
const spectral = localFont({
  src: [
    { path: "../fonts/spectral-v15-latin-regular.woff2", weight: "400", style: "normal" },
    { path: "../fonts/spectral-v15-latin-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/spectral-v15-latin-600.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-spectral",
  display: "swap",
});

const unbounded = localFont({
  src: [
    { path: "../fonts/unbounded-v12-latin-regular.woff2", weight: "400", style: "normal" },
    { path: "../fonts/unbounded-v12-latin-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/unbounded-v12-latin-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-unbounded",
  display: "swap",
});

const inter = localFont({
  src: [
    { path: "../fonts/inter-latin-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/inter-latin-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/inter-latin-600.woff2", weight: "600", style: "normal" },
    { path: "../fonts/inter-latin-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-inter",
  display: "swap",
});

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${spectral.variable} ${unbounded.variable} ${inter.variable} contents`}>{children}</div>;
}
