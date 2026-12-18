"use client";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { useLocale, useTranslations } from "next-intl";
import { FormEvent, useMemo, useState } from "react";
import { authLanguageMetadata } from "@/features/auth/authLanguage";
import { authRateLimit } from "@/features/auth/authRateLimit";
import { EmailCodeForm } from "@/features/auth/EmailCodeForm";
import { getPublicAppOrigin, isLocalDevelopmentOrigin } from "@/lib/publicAppOrigin";
import { button, FIELD, FIELD_HINT, FIELD_LABEL, notice } from "@/features/ui/design";

type MagicLinkFormProps = {
  nextPath?: string;
  shouldCreateUser?: boolean;
};

export function MagicLinkForm({ nextPath = "/dashboard", shouldCreateUser = false }: MagicLinkFormProps) {
  const t = useTranslations("auth.magicLinkForm");
  const locale = useLocale();
  const supabase = useMemo(
    () =>
      createSupabaseClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          auth: {
            autoRefreshToken: false,
            detectSessionInUrl: false,
            flowType: "implicit",
            persistSession: false,
          },
        }
      ),
    []
  );
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">("idle");
  const [message, setMessage] = useState<string>("");
  const sentMessage = shouldCreateUser ? t("sentInvitation") : t("sentExisting");

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus("loading");
    setMessage("");

    const origin =
      getPublicAppOrigin(window.location.origin) ||
      (isLocalDevelopmentOrigin(window.location.origin) ? window.location.origin : "");

    if (!origin) {
      setStatus("error");
      setMessage(t("configurationError"));
      return;
    }


    const redirectTo = new URL("/auth/callback", `${origin}/`);
    redirectTo.searchParams.set("next", nextPath);

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: redirectTo.toString(),
        shouldCreateUser,
        // Nur fuer ein neu angelegtes Konto wirksam; bestehende Konten behalten
        // ihre gespeicherte Mailsprache (siehe authLanguage.ts).
        data: authLanguageMetadata(locale),
      },
    });

    // Die neutrale Meldung ist Absicht und bleibt: Ob es zu einer Adresse ein
    // Konto gibt, darf ein Formular nicht verraten - sonst laesst sich damit
    // die Mitgliederliste abfragen. Deshalb sieht der Fall "kein Konto"
    // genauso aus wie der Erfolg.
    //
    // Falsch war, dass auch BETRIEBLICHE Fehler so aussahen. Wer das
    // Stundenlimit fuer Mails reisst, bekam "Wir senden dir einen Link" und
    // wartete auf eine Mail, die nie kommt. Das Limit sagt nichts darueber
    // aus, ob das Konto existiert - es darf also benannt werden.
    const limit = authRateLimit(error);
    if (limit) {
      setStatus("error");
      setMessage(limit.kind === "cooldown" ? t("rateLimitedCooldown", { seconds: limit.seconds }) : t("rateLimited"));
      return;
    }

    setStatus("sent");
    // Der Link zeigt auf die konfigurierte Adresse, nicht auf die, auf der man
    // gerade steht. Normalerweise dasselbe. Auf einer Vorschau-Adresse nicht -
    // dann fuehrt der Link woandershin, und das faellt niemandem auf, weil er
    // ja funktioniert, nur eben auf der anderen Seite. Nicht blockieren: Eine
    // Alias-Domain (mit und ohne www) wuerde sonst die Anmeldung ganz
    // verhindern. Nur sagen, wohin es geht.
    setMessage(
      origin === window.location.origin ? sentMessage : t("originMismatch", { origin })
    );
  };

  return (
    <>
    <form onSubmit={onSubmit} className="grid gap-3">
      <label htmlFor="email" className={FIELD_LABEL}>
        {t("emailLabel")}
      </label>
      <input
        id="email"
        type="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder={t("emailPlaceholder")}
        className={FIELD}
      />
      <button
        type="submit"
        disabled={status === "loading"}
        className={button("primary", "md", "w-full")}
      >
        {status === "loading" ? t("submitting") : t("submit")}
      </button>
      <p className={FIELD_HINT}>
        {t("hint")}
      </p>
      {message ? (
        <p
          role={status === "error" ? "alert" : "status"}
          className={status === "error" ? notice("alert") : "text-small text-muted"}
        >
          {message}
        </p>
      ) : null}
      {/* Weil die Erfolgsmeldung bewusst neutral ist - sie darf nicht
          verraten, ob es das Konto gibt -, braucht sie einen Weg nach vorn
          fuer den Fall, dass nichts ankommt. Sonst wartet man auf eine Mail
          und weiss nicht, woran es liegen koennte. */}
      {status === "sent" ? (
        <p className={FIELD_HINT}>{t("noMailHint")}</p>
      ) : null}
    </form>

    {/* Neben dem Formular und nicht darin: Ein Formular im Formular ist kein
        gueltiges HTML, und der Browser wirft das innere kommentarlos weg.
        Die Adresse steht hier im Zustand - auf /start kommt sie aus einem
        Cookie, weil dort zwischendurch weitergeleitet wird. */}
    {status === "sent" ? <EmailCodeForm defaultEmail={email} nextPath={nextPath} /> : null}
    </>
  );
}
