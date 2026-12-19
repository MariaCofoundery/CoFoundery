"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { verifyEmailCodeAction } from "@/features/auth/emailCodeActions";
import { button, FIELD, FIELD_HINT, FIELD_LABEL, notice } from "@/features/ui/design";

/**
 * Das Feld fuer den Code aus der Mail.
 *
 * Steht an beiden Anmeldewegen - auf /start und auf /login -, weil der Fall,
 * fuer den es gebaut ist, an beiden auftritt: In einer App vom Startbildschirm
 * fuehrt der Link aus der Mail nach draussen in den Browser und nicht zurueck.
 *
 * Es ist der ZWEITE Weg, nie der erste: Der Link ist bequemer, solange er
 * funktioniert. Deshalb steht das Feld unter der Mailmeldung und nicht
 * darueber.
 */
export function EmailCodeForm({
  defaultEmail,
  nextPath,
  inviteCode = null,
}: {
  /** Bekannt, wenn gerade von hier aus gesendet wurde - sonst wird gefragt. */
  defaultEmail: string | null;
  nextPath: string;
  /** Persoenlicher Einladungscode, wenn jemand ueber /e/<code> gekommen ist. */
  inviteCode?: string | null;
}) {
  const t = useTranslations("auth.emailCode");
  const [email, setEmail] = useState(defaultEmail ?? "");
  const [token, setToken] = useState("");
  const [error, setError] = useState<"invalid" | "expired" | "failed" | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    // Nur in der App vom Startbildschirm: Dort ist der Code nicht die
    // Ausweichmoeglichkeit, sondern der einzige Weg hinein - und das gehoert
    // dann auch dahin geschrieben. Im Browser waere derselbe Satz Ballast.
    setIsStandalone(
      window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    );
  }, []);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      // Bei Erfolg antwortet die Aktion mit einer Weiterleitung und kommt hier
      // nie an. Was zurueckkommt, ist immer ein Fehler.
      const result = await verifyEmailCodeAction({ email, token, nextPath, inviteCode });
      setError(result?.reason ?? "failed");
    });
  };

  return (
    <form onSubmit={submit} className="mt-5 grid gap-3 border-t border-line pt-5">
      <p className={FIELD_LABEL}>{t("title")}</p>
      <p className={FIELD_HINT}>
        {isStandalone ? t("hintInApp") : t("hint")}
      </p>

      {defaultEmail ? (
        <p className={FIELD_HINT}>{t("forEmail", { email: defaultEmail })}</p>
      ) : (
        <>
          <label htmlFor="code-email" className={FIELD_LABEL}>
            {t("emailLabel")}
          </label>
          <input
            id="code-email"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={FIELD}
          />
        </>
      )}

      <label htmlFor="code-token" className={FIELD_LABEL}>
        {t("codeLabel")}
      </label>
      <input
        id="code-token"
        name="token"
        required
        value={token}
        onChange={(event) => setToken(event.target.value)}
        // one-time-code laesst das Telefon den Code ueber der Tastatur
        // anbieten, statt zwischen Mail und App hin und her zu wechseln.
        autoComplete="one-time-code"
        inputMode="numeric"
        // Ziffern, aber KEIN type="number": Das macht auf dem Rechner Pfeilchen
        // zum Hoch- und Runterzaehlen an ein Feld, in dem es nichts zu zaehlen
        // gibt, und schluckt fuehrende Nullen.
        pattern="[0-9 ]*"
        maxLength={10}
        placeholder="123456"
        className={FIELD.replace("text-body", "text-heading tracking-[0.3em]")}
      />
      <button
        type="submit"
        disabled={pending}
        className={button("secondary", "md", "w-full")}
      >
        {pending ? t("submitting") : t("submit")}
      </button>

      {error ? (
        <p role="alert" className={notice("alert")}>
          {t(`errors.${error}`)}
        </p>
      ) : null}
    </form>
  );
}
