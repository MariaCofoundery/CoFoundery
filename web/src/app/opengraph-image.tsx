import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

/**
 * Vorschaubild, wenn jemand made2found.de teilt (LinkedIn, WhatsApp, Slack ...). Gilt fuer alle Seiten ohne eigenes
 * Bild; Blogbeitraege bringen ihr Titelbild selbst mit. Markenflaeche wie in der App (Nachtblau), Logo, ein Satz.
 */
export const alt = "Made2Found – Erst reden. Dann gründen.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const [logo, bold, medium] = await Promise.all([
    readFile(path.join(process.cwd(), "public/brand/made2found-logo-on-dark.png")),
    // Die Markenschrift als feste Schnitte: der Bildgenerator liest kein woff2 und keine variable Schrift.
    readFile(path.join(process.cwd(), "src/app/fonts/schibsted-grotesk-latin-800.ttf")),
    readFile(path.join(process.cwd(), "src/app/fonts/schibsted-grotesk-latin-500.ttf")),
  ]);
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "radial-gradient(circle at 85% 15%, #2b2a6b 0%, #17173a 55%, #121230 100%)",
          color: "#ffffff",
          fontFamily: "Schibsted Grotesk",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse kennt kein next/image */}
        <img src={logoSrc} width={400} height={100} alt="" />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, display: "flex", flexWrap: "wrap" }}>
            <span>Erst reden.&nbsp;</span>
            <span style={{ backgroundImage: "linear-gradient(90deg, #5ee6e6, #8b5cf6)", backgroundClip: "text", color: "transparent" }}>Dann gründen.</span>
          </div>
          <div style={{ marginTop: 28, fontSize: 34, fontWeight: 500, color: "#c8cae8", maxWidth: 940 }}>
            Für Mitgründer:innen und Gründungsteams. Ohne Score, ohne Typen.
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Schibsted Grotesk", data: bold, weight: 800, style: "normal" },
        { name: "Schibsted Grotesk", data: medium, weight: 500, style: "normal" },
      ],
    },
  );
}
