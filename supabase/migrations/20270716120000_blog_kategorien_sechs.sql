-- ---------------------------------------------------------------------------
-- Blog-Kategorien: sechs statt fuenf (Maria, 28.12.2026: "ja, so wie vorgeschlagen")
-- ---------------------------------------------------------------------------
--
-- Die fuenf ersten Kategorien deckten nur das Team ab. Seit den acht
-- Themenwelten fehlt alles, was die Person selbst betrifft (Identitaet, Mut,
-- Umsetzung, Kraft). Deshalb:
--   * "Struktur und Fuehrung" heisst jetzt "Entscheiden und Fuehren"
--     (Kurzadresse entscheiden-und-fuehren; die alte leitet next.config.mjs um);
--   * neu: "Du und das Gruenden";
--   * Reihenfolge: Zu zweit, Konflikte, Entscheiden, Du, Erfahrungen, Neues.
--
-- Vorsichtig geschrieben, weil Kategorien im Admin editierbar sind: Umbenannt
-- wird nur, was noch unter der alten Kurzadresse steht; die neue Kategorie
-- kommt nur dazu, wenn es die Kurzadresse noch nicht gibt. Beitraege behalten
-- ihre Kategorie (die id bleibt dieselbe).
-- ---------------------------------------------------------------------------

update public.blog_categories
   set slug = 'entscheiden-und-fuehren',
       name_de = 'Entscheiden und Führen',
       name_en = 'Decisions and leadership',
       description_de = 'Wie ihr entscheidet, wer wofür zuständig ist und wie Führung wächst, wenn das Team größer wird.',
       description_en = 'How you decide, who owns what, and how leadership grows as the team gets bigger.'
 where slug = 'struktur-und-fuehrung'
   and not exists (select 1 from public.blog_categories where slug = 'entscheiden-und-fuehren');

insert into public.blog_categories (slug, name_de, name_en, description_de, description_en, sort_order)
values ('du-und-das-gruenden', 'Du und das Gründen', 'You and founding',
        'Zweifel, Mut, ins Tun kommen, Kraft behalten: was das Gründen mit dir als Mensch macht.',
        'Doubt, courage, getting things done, keeping your energy: what founding does to you as a person.', 4)
on conflict (slug) do nothing;

update public.blog_categories set sort_order = 3 where slug = 'entscheiden-und-fuehren';
update public.blog_categories set sort_order = 4 where slug = 'du-und-das-gruenden';
update public.blog_categories set sort_order = 5 where slug = 'erfahrungen';
update public.blog_categories set sort_order = 6 where slug = 'neues';
