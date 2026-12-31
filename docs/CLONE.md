# Bookingium for other industries (this clone)

This repository is the main app (`bennischober/bookingium-app`) plus one layer: the
**Branchenprofil** (edition). Einstellungen › Allgemein › Branche switches a computer between

- **Musik**: the main app as it is,
- **Allgemein**: Kunden, Aufträge and Einsatzorte instead of Bands, Events, Clubs and Festivals,
- **Vermietung** (Ferienwohnungen, Unterkünfte): Gäste, Buchungen and Unterkünfte,
- **Bau** (Bauunternehmen, Bauleitung, Planung): Auftraggeber, Projekte and Baustellen, with
  schedule, costs, organisation and notes for each project.

Allgemein, Vermietung and Bau hide hotels, map, tours, releases, marketing, agency bookings,
management, own events (Eigene Events), the concert contract, the Tagesablauf, ticket prices and posters, and give the
renamed pages their own menu icons.

The data model is the same in all; switching back shows everything again. Auto-updates come
from this repository's releases (`electron-builder.yml`, `publish`).

## An app of its own

The clone installs as **Bookingium Branchen**, next to the main app, never over it:

| What                                        | Clone                                                  | Main app                         |
| ------------------------------------------- | ------------------------------------------------------ | -------------------------------- |
| appId (installer, uninstall entry, taskbar) | `com.bookingium.branchen`                              | `com.bookingium.app`             |
| Name, executable, shortcut                  | `Bookingium Branchen`                                  | `Bookingium`                     |
| Data folder                                 | `%APPDATA%\bookingium-branchen`                        | `%APPDATA%\bookingum-app`        |
| Installer                                   | `Bookingium-Branchen-Setup-<version>.exe`              | `Bookingium-Setup-<version>.exe` |
| Versions                                    | year.month.count: `2026.12.0`, `2026.12.1`, `2027.1.0` | `1.x.y`                          |

The release button (`release.yml`) picks the version itself; there is no bump to choose.
Clone releases up to 1.13.0 still used the main app's identity; installing 2026.12.0 or later
over one of those puts the new app next to it and leaves the old one and its data alone.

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
# keep electron-builder.yml (publish on Webberjoe/bookingium_clon, appId, names), the data
# folder in src/main/index.ts and package.json's version (year.month.count) as the clone's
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

## Stays (rental edition)

A booking is a deal memo: its date is the arrival, its venue the unit (venue kind `venue` =
Ferienwohnung, `festival` = Zimmer). Departure, adults, children's ages, pets, channel and the
channel's booking number live in the clone's own table `rental_stay` (`src/main/rental`). It is
not a drizzle migration - the main app numbers its migrations, and a clone migration in between
would clash on every sync - but `ensureRentalTables()`, run right after the main app's
migrations (`db/migrate.ts`). The sync carries it like `event_advancing` (`sync/merge.ts`,
`sync/tables.ts`). A booking without a stored stay counts as one night. The wizard asks for the
stay in step 2, the booking page shows it (`components/rental`), and both warn when another
booking of the same unit shares a night (`findConflicts`; departure day = next arrival is fine).

## Simple rental edition

The rental edition is built for hosts who do not want to learn software. What it changes beyond
wording:

| What                                                                                                                                                                                                  | Where                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Menu: main pages only (`mainRoutes` in `EDITIONS`), every other page under "Weitere Bereiche", closed until opened                                                                                    | `edition.ts`, `getSplitRoutes` (`routing.ts`), `app-sidebar.tsx`               |
| Start page "Heute": arrivals, departures, occupied units, to-dos, first steps, occupancy of the month                                                                                                 | `pages/rental/RentalTodayPage.tsx`                                             |
| Belegungsplan as a page (module `occupancy`, hidden in the other editions); a click on a free day opens a new booking                                                                                 | `pages/rental/OccupancyPage.tsx`, `components/rental/OccupancyPlan.tsx`        |
| New booking on one screen (unit, dates, guests with + and -, channel, guest, price, status) instead of the wizard; `CreateEventWizard` hands over in the rental edition, so every entry point gets it | `components/rental/RentalBookingDialog.tsx`, `rental.createBooking`            |
| Booking page without tabs or page-wide edit mode: to-dos as ticks, stay, guest, payment, each changed in place                                                                                        | `pages/rental/RentalBookingPage.tsx`, `components/rental/BookingSections.tsx`  |
| Guests with address, phone, e-mail: a guest is a band with a company of its own holding the contact data (where invoices to a band look); a shared company is split off on the first save             | `rental/RentalGuestService.ts`, `pages/rental/RentalGuests*.tsx`               |
| First start on an empty computer: choose the industry, then (rental) own data, units with price, channels                                                                                             | `components/rental/SetupAssistant.tsx`, `rental.setup`, IPC `edition:isStored` |
| Demo data of a house with three Ferienwohnungen (dev and e2e only); `BOOKINGIUM_NO_SEED=1` starts empty like an installed app                                                                         | `rental/seedRental.ts`, `db/seed.ts`, `index.ts`                               |

The router picks the rental pages at module scope (`router.tsx`), like the menu titles: the
edition is fixed per window load. `tests/e2e/rental-simple.spec.ts` fails when a main rental page
names a band, show, event, deal, club, festival or tour.

The menu's main pages can be chosen per computer in Einstellungen › Allgemein › Menü
(`lib/menuChoice.ts`, `components/settings/MenuCard.tsx`); without a choice the edition's
`mainRoutes` apply.

A unit is described in `rental_unit` too (size, who fits, rooms, amenities, times;
`RentalUnitDetails`, `UnitDetailsPanel`), and its price list knows a price per person or per
unit, a weekend surcharge, the final cleaning and a minimum stay. Every unit has a colour of its
own, derived from its id (`components/rental/unitColor.ts`).

In the rental edition the units have pages of their own as well: the list `RentalUnitsPage`, the
page `RentalUnitPage` and the window `RentalUnitDialog` (name, kind, description, address;
`rental.createUnit` / `updateUnit` / `deleteUnit`, which refuses a unit with bookings). The club
form and page with company, genres and territory stay music only.

A unit's colour (`details.color`, column `rental_unit.color`) is picked in its window; without a
pick `autoUnitColor` derives one from the venue id. `useUnitColor()` reads it everywhere.

Mail templates: `edition/placeholders.ts` gives the placeholders the edition's names ({Gast},
{Kunde} for {Band}); both names fill, and the settings show the edition's.

### General edition

The same parts, with its own nouns: `mainRoutes` (Heute, Kalender, Aufträge, Kunden, Rechnungen,
Einsatzorte), the start page `pages/general/GeneralTodayPage.tsx`, a job on one screen
(`components/general/JobDialog.tsx`, chosen in `CreateEventWizard`), and the guest pages as
customer pages - their texts go through `dictionary.ts` templates, so they read "Kunde" and
"Auftrag" there. The setup assistant asks the general edition for the own data only.
A job has its own page `pages/general/GeneralJobPage.tsx` instead of the tabbed `EventHubPage`:
what, when and where, the customer (`GuestSection`), the net price with invoices
(`PaymentSection` with `job`), notes and documents.
`tests/e2e/general-simple.spec.ts` covers it.

A job's last day, times and offer lines live in `rental_job` (`rental/job.ts` rules,
`JobService.ts` writes, `jobDetails.ts` reads). With lines the price (`guarantee_cents`) is their
sum and cannot be typed apart; lines that no longer add up to it are neither printed nor billed.
`repeatJob` copies a job to other days and leaves out a day that has it already.

## Construction edition (Bau)

The general edition's job pages with the module `construction` on top: a project is a deal memo,
up to ten years long (`maxJobDays()`), and its page (`pages/construction/ConstructionProjectPage.tsx`)
has the job page as its first tab. Four own tables, made by `ensureConstructionTables()`
(`src/main/construction/tables.ts`) and carried by the sync like the rental ones:

- `build_party`: a place in the org chart, below another one; without a project it belongs to the
  own company (page Organisation).
- `build_task`: a Vorgang with Soll and Ist dates, progress, predecessor and who does it.
- `build_cost`: a trade's budget, contract, Nachträge and invoices, net, by DIN 276 Kostengruppe.
- `build_note`: a dated note, also a to-do with a due date, linked to a task, cost line or place.
  The links stay inside one project (`ConstructionService.ts` checks them).

Every figure is worked out in `construction/project.ts` (pure): a delay moves the tasks that start
after the late one, unless there is a gap that takes it up; the cost forecast is the budget until a
trade is awarded, then contract plus Nachträge (or what is billed, if more), and the billed sum once
it is `settled`. The Soll dates never move by themselves.

The to-dos are not the main app's Wiedervorlagen, and `billed_cents` is typed in, not summed from
receipts. `tests/construction.test.ts` and `tests/e2e/construction.spec.ts` cover the edition.

## Prices, blocked periods, cleaning, report (rental)

Rule for all of it: the program points something out and asks; it never changes a price, a date or
a booking by itself.

| What                                                                                                                                                                                                                                      | Where                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Price as typed (gross, `price_gross_cents`); after a rebooking the new list price comes back as a question                                                                                                                                | `bookingPrice`, `updateBooking`                                       |
| Blocked periods (`rental_block`): refused over a booking; a booking over one asks                                                                                                                                                         | `RentalCalendarService.ts`, `components/rental/BlockDialog.tsx`       |
| Portal calendars per unit (`rental_feed`, read every 30 minutes, cached per computer in `rental_feed_cache`): nights taken there and unknown here are reported                                                                            | `rental/availability.ts`, `PortalGaps.tsx`, `UnitCalendarSection.tsx` |
| One calendar file per unit for the portals, in a shared cloud folder (`rentalCalendarFolder`, per computer): own bookings and blocks only, no names, no prices, no portal nights                                                          | `busyCalendar`                                                        |
| Nights to free in other channels after a move or cancellation (`rental_stay.releases`)                                                                                                                                                    | open item `release`                                                   |
| Cancellation with its fee; an unbilled fee is the open item `cancellation`                                                                                                                                                                | `CancelBookingDialog.tsx`, `cancelBooking`                            |
| Account, amount incl. Kurbeitrag and EPC QR code on the Buchungsbestätigung, only for a valid IBAN and an unpaid stay the house collects itself                                                                                           | `paymentOf` in `letterText.ts`                                        |
| Kurbeitrag and the pets' part of the price as entered or read (`tax_cents`, `pet_fee_cents`; null: by the unit's rates). A portal's guest transfers just these two to the house: open item `deposit`, and no commission on the pets' part | `transferCents` in `stay.ts`, `CostBreakdown.tsx`                     |
| A Buchungsbestätigung (PDF) read again updates its booking (same unit and arrival) instead of adding one; the PDF is kept as document type `booking_confirmation`; a mail with one says whether it is stored                              | `confirmation.ts`, `updateFromConfirmation`, `ConfirmationHint.tsx`   |
| Bookings imported before 2026.12.11 are completed from the letters in the mailbox (only gaps; Kurbeitrag else from the notes), offered on the start page                                                                                  | `confirmationRefill.ts`, `RefillBookings.tsx`                         |
| Costs per year (`rental_cost`: per year, month, bed, stay or percent of revenue) and the Reingewinn after commission, VAT and costs                                                                                                       | `rental/costs.ts`, `CostSection.tsx`, `profitOf` in `reportSums.ts`   |
| Putzplan and Auswertung, tabs of the Belegungsplan; "geputzt" is kept with the departure (`cleaned_for`), so a moved one opens again                                                                                                      | `RentalReportService.ts`, `CleaningPlan.tsx`, `YearReport.tsx`        |

Known limits: Booking.com names every taken night "CLOSED - Not available", so its booking on
exactly the nights of a direct one looks like our own block. A
portal booking that vanished from the portal's calendar is reported (`portalLosses`) only once that
computer has seen it there; it is never cancelled by itself. Portals read the file only every few hours, and it is written only while the app runs.

## What goes to the guest or customer

The music modules the editions hide have counterparts there (2026.12.9):

| Music                         | Rental                                                   | General                           | Where                                                                                      |
| ----------------------------- | -------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------ |
| Concert contract, offer       | Buchungsbestätigung                                      | Angebot, Auftragsbestätigung      | `rental/letterText.ts` (texts, de/en), `rental/LetterService.ts`, `EditionLetterPrintPage` |
| Advancing mail and its status | Anreiseinfos (the unit's `arrivalInfo`: way, keys, WLAN) | Vorabklärung                      | `preparationMail` in `letterText.ts`, status in `event_advancing`                          |
| Verteiler of clubs            | guests (units are no source)                             | customers next to sites           | `customerSources` in `ContactListRepository`, kind `customer`                              |
| Papers for shows abroad       | –                                                        | A1-Bescheinigung for a job abroad | `PapersSection`, open item `papers`; "abroad" from the invoicing company's country         |

Both pages show them in `LetterSection`. The mails open in the compose window
(`ipc/editionMail.ts`); a sent confirmation is noted in `deal_memo.contract_sent_at`, a sent
Anreiseinfos / Vorabklärung sets the advancing status "angeschrieben". Without a stored address
the send button stays off. `tests/edition_letters.test.ts`, `tests/e2e/edition-letters.spec.ts`.

E2E windows open off screen and without focus (`present` in `app/windows.ts`), so a run never
covers other windows; `BOOKINGIUM_E2E_FOREGROUND=1` shows them.

## Austria (open)

Hosts in Austria (first case: Mittersill, Pinzgau) work differently from German ones. The rental
edition handles the VAT rate and the registration check so far, nothing else yet. Check the
points below with an Austrian Steuerberater before building anything.

| Topic               | Germany (what the app does)              | Austria                                                                                                                                                               |
| ------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accounting export   | DATEV (`datevRouter`, DATEV upload mail) | No DATEV. Austrian accountants mostly use BMD (NTCS) or RZL. The export format has to come from the host's accountant; until then the DATEV module is of no use there |
| VAT on Beherbergung | 7 %                                      | 10 %, the default once the host's address is in Austria (`LODGING_VAT_RATE` in `RentalStayService.ts`); a rate set on the booking wins                                |
| Small business      | Kleinunternehmer (§ 19 UStG)             | Kleinunternehmerregelung with its own threshold; many private hosts invoice without USt                                                                               |
| Tax passed through  | Kurbeitrag / Gästebeitrag                | Ortstaxe / Nächtigungsabgabe per Land, in Salzburg plus Mobilitätsabgabe; other rules for children                                                                    |
| Cash                | no register duty for small hosts         | Registrierkassenpflicht (RKSV) from certain turnover and cash thresholds                                                                                              |
| Registration        | see `docs/REGISTRATION.md`               | electronic registration for every guest, travel document of foreign guests (already checked)                                                                          |
| E-invoice           | XRechnung / ZUGFeRD                      | ebInterface (public sector)                                                                                                                                           |

How to switch: the house's country already comes from the host's address
(`registrationCountry` in `src/main/rental/registration.ts`). VAT default, tax wording and the
accounting export should follow the same switch, not a separate setting.
