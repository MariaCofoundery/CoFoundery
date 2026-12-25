import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getMyExpertProfile } from "@/features/experts/profileData";
import { notice } from "@/features/ui/design";

/**
 * Fuer Fachleute an den Stellen, an denen sonst noch einmal "Womit ich helfe" gefragt wird (Kurzprofil, Connect-Angebot
 * mit Fachwissen): ein Satz, dass Pakete und Sprechstunde im Fachleute-Profil stehen. Nichts wird uebernommen oder
 * abgeglichen - Kurzprofil, Netzwerk und Fachleute-Profil bleiben getrennte Freigaben. Wer keine Fachperson ist
 * (Stufe unter 2), sieht nichts.
 */
export async function ExpertProfileElsewhere({ client, place, className = "mt-2" }: { client: SupabaseClient; place: "shortProfile" | "listing"; className?: string }) {
  const mine = await getMyExpertProfile(client).catch(() => null);
  if (!mine || mine.tier < 2) return null;
  const t = await getTranslations("advisor.offer.elsewhere");
  return (
    <p className={`${className} ${notice("neutral")}`} data-expert-profile-elsewhere={place}>
      {t(place)}{" "}
      <Link href="/advisor/anbieten/profil" className="font-semibold text-action-ink underline-offset-4 hover:underline">
        {t("cta")}
      </Link>
    </p>
  );
}
