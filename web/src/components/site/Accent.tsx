import s from "@/components/site/site.module.css";

/**
 * Setzt das Ende einer Ueberschrift in die kursive Serifenschrift, ohne den Satz anzufassen: "accent" muss das
 * Satzende sein. Passt es nicht (Text geaendert, andere Sprache), steht der Satz einfach ohne Akzent da.
 */
export function Accent({ text, accent }: { text: string; accent: string }) {
  if (!accent || !text.endsWith(accent)) return <>{text}</>;
  const before = text.slice(0, text.length - accent.length).trimEnd();
  return <>{before ? `${before} ` : null}<em className={s.serif}>{accent}</em></>;
}
