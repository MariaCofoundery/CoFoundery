import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ProfileAvatar } from "@/features/profile/ProfileAvatar";
import { chip } from "@/features/ui/design";

/**
 * Kopf einer Fachperson in Listen (Vorschlaege, Uebersicht): Foto oder Initialen, Name, Marke. Die Marke
 * "aufgenommen"/"Fachperson" ist keine Note - es gibt keine Zahlen, Sterne oder Reihenfolgen nach Guete.
 */
export async function ExpertHead({
  userId,
  name,
  tier,
  photo,
  headline,
  size = "md",
}: {
  userId: string;
  name: string;
  tier: number;
  photo?: { avatarId?: string | null; avatarUrl?: string | null };
  /** Titelzeile aus dem Steckbrief (Etappe B), freiwillig. */
  headline?: string | null;
  size?: "md" | "sm";
}) {
  const t = await getTranslations("advisor.offer.expertProfile");
  const box = size === "md" ? "h-14 w-14" : "h-10 w-10";
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ProfileAvatar
        displayName={name || "?"}
        avatarId={photo?.avatarId ?? undefined}
        imageUrl={photo?.avatarUrl ?? undefined}
        alt=""
        className={`${box} shrink-0 rounded-full object-cover`}
        fallbackClassName={`flex ${box} shrink-0 items-center justify-center rounded-full bg-action text-body font-bold text-white`}
      />
      <div className="min-w-0">
        <Link href={`/fachleute/${userId}`} className="block truncate text-body font-semibold text-ink underline-offset-4 hover:underline">
          {name}
        </Link>
        {headline ? <p className="truncate text-small text-muted">{headline}</p> : null}
        <span className={`mt-1 inline-flex ${chip("action")}`}>{tier >= 3 ? t("badgeExpert") : t("badgeAdmitted")}</span>
      </div>
    </div>
  );
}
