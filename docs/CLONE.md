# Bookingium for other industries (this clone)

This repository is the main app (`bennischober/bookingium-app`) plus one layer: the
**Branchenprofil** (edition). Einstellungen › Allgemein › Branche switches a computer between

- **Musik**: the main app as it is,
- **Allgemein**: Kunden, Aufträge and Einsatzorte instead of Bands, Events, Clubs and Festivals,
- **Vermietung** (Ferienwohnungen, Unterkünfte): Gäste, Buchungen and Unterkünfte.

Allgemein and Vermietung hide hotels, map, tours, releases, marketing, agency bookings,
management, the concert contract, the Tagesablauf, ticket prices and posters, and give the
renamed pages their own menu icons.

The data model is the same in both; switching back shows everything again. Auto-updates come
from this repository's releases (`electron-builder.yml`, `publish`).

## Where the layer lives

| What                                                                                                      | Where                                                                          |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Editions, modules, fields                                                                                 | `src/main/edition/edition.ts`                                                  |
| Wording for every `t('…')` string with a music noun: one template per string, nouns per edition (DE + EN) | `src/main/edition/dictionary.ts` (`TEMPLATES`, `NOUNS`)                        |
| Nouns for labels (TERMS)                                                                                  | `src/main/api/terms.ts` (`GENERAL_TERMS_*`, `RENTAL_TERMS_*`)                  |
| Menu icons per edition                                                                                    | `src/renderer/src/lib/routing.ts` (`EDITION_ICONS`)                            |
| Stored per computer (`ui-edition.json`), preload                                                          | `src/main/app/edition.ts`, `src/preload/index.ts`                              |
| Settings card                                                                                             | `src/renderer/src/components/settings/EditionCard.tsx`                         |
| Hidden pages / buttons / fields                                                                           | `isRouteInEdition` (routing.ts), `isModuleShown` / `isFieldShown` in the pages |
| Guards                                                                                                    | `tests/edition_guard.test.ts`, `tests/e2e/edition.spec.ts`                     |

`git grep -l "edition/edition'" src` lists every main-app file the layer hooks into (plus
`translate.ts`, which calls `editionText`, and `en.ts`, which adds `editionEn`).

## Bringing over the main app's newest work

```sh
git fetch upstream            # upstream = https://github.com/bennischober/bookingium-app.git
git checkout -b sync/upstream-<date> origin/main
git merge upstream/main       # conflicts only where a hook sits; keep both sides
# keep electron-builder.yml publish on Webberjoe/bookingium_clon
BOOKINGIUM_NO_SANDBOX=1 pnpm test   # edition_guard lists new strings that need general wording
```

`tests/edition_guard.test.ts` fails for every new UI string that names Band, Event, Club,
Festival, Show … and has no entry in `dictionary.ts`. Add a template there, with tokens like `[A.den]` ("den Auftrag" / "die Buchung") instead of the noun, (or to
`KEPT_AS_IS`, or the file to `MUSIC_ONLY_FILES` if it belongs to a hidden module). A new music
module in the main app gets an `EditionModule` and an `isModuleShown` check where it appears.

## Adding another industry

Add an id to `EditionId` and `EDITIONS` (`edition.ts`), its nouns to `NOUNS` (`dictionary.ts`)
and the TERMS (`terms.ts`), its icons to `EDITION_ICONS` (`routing.ts`) and an option to
`EditionCard.tsx`. The templates need no change; the guard test fills every template with the
new nouns and fails on a missing form.
