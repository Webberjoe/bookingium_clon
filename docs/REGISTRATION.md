# Gästemeldung (Meldeschein) – rental edition

Status 2026-12-03: The shared core is built (`src/main/rental/registration.ts`). The booking page
lists what a stay still lacks for the Meldeschein. Bookingium does not send anything to a
registration system yet: none of the systems publishes its interface. The specifications have to
be requested first (see "Next steps").

## Shared core

Every system we looked at wants the same data:

| Data                                                        | Where it is in Bookingium                                                                                                                                                                                                                |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Arrival, departure, unit                                    | booking + `rental_stay`                                                                                                                                                                                                                  |
| Travellers: name, date of birth, nationality                | `rental_stay.travellers`, one per line, read by `parseTravellers`. Filled from the guest (`rental_guest`: date of birth, nationality, document, companions) when the booking is made, and again on a save of the guest while still empty |
| Travel document (Austria, foreign guests only, Meldegesetz) | 4th column of the travellers line, kept with the guest                                                                                                                                                                                   |
| Main guest's home address                                   | `rental_stay.guest_address`                                                                                                                                                                                                              |
| Guest's e-mail (digital guest card / app)                   | the guest's contact data                                                                                                                                                                                                                 |

What differs between systems is only the wire format and the host's access IDs. A system's
adapter therefore maps the shared core to its format. Write it once its specification is here,
not by guesswork.

## Systems

| System                                  | Where                                                                                                  | Interface                                                                                                                                                              | What the host provides                                                                                                      | What comes back                                                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **Allgäu-Walser-Pass / Tramino** (OATS) | Oberallgäu, Kleinwalsertal, incl. **Bad Hindelang** (Kurbeitragssatzung)                               | HTTP endpoint + API key per host, spec not public. Vendor contact: see allgaeu-walser-service.de/gastgeber/pms.html                                                    | In Tramino under _Pass → Einstellungen → PMS Schnittstelle_: endpoint URL and API key. Self-check-in in Tramino must be off | Meldeschein PDF, Gästekarte PDF/QR (Bad Hindelang PLUS), e-mail with app link. The ski chip card is linked in the Meldeschein |
| **feratel Deskline 3.0**                | Most of Austria, incl. **Land Salzburg**, parts of Germany and Switzerland                             | `visitortax.deskline.net`, SOAP and REST (`ProcessData.asmx/ImportPMSString`, `Services.asmx/PrintVTForm`, `GetVTInfo` …). Spec from feratel, enabled per municipality | Firmen-ID, Organisations-ID, country of the house (per Smoobu the most common setup error)                                  | Meldeschein number, form print, guest card per municipality (feratel can mail a mobile guest card)                            |
| **CapCorn** (CapTicket)                 | **Zell am See-Kaprun** Sommerkarte (`capcorn.medatec.at`), Saalbach JokerCard (`saalbach.capcorn.net`) | A proxy in front of feratel Deskline: the same calls, only the base URL changes. Registrations then appear in CapTicket                                                | as for feratel                                                                                                              | as for feratel. Guest cards are printed only in CapTicket                                                                     |
| **AVS**                                 | 320+ places in Germany                                                                                 | Web service or XML, chosen by the tourist office. Spec from AVS through the tourist office                                                                             | Firmen-ID, Spa-Management-ID (place), Objekt-ID per unit (from the tourist office)                                          | Meldeschein PDF, guest card / digital guest card per place                                                                    |

So two adapters (feratel, which also covers CapCorn, and Tramino) cover Allgäu and Salzburg.
AVS covers most of the rest of Germany.

## How others do it

- **Smoobu**: one integration each for AVS and feratel. The access IDs are entered per property.
  Changes after sending (e.g. a later departure) the host makes by hand in the feratel web
  client, because Smoobu does not send them. The Allgäu-Walser integration is in preparation.
- **Chekin**: online check-in before arrival collects the guest data. Then it sends to AVS,
  feratel or Allgäu-Walser-Pass within 24 h. For AVS the municipality must enable Chekin first.
- **Casablanca, Zimmersoftware, Winhotel, Cloudbeds, Apaleo**: Tramino via endpoint + API key.

Lesson: the IDs are per house or unit, the guest data comes from check-in or the booking, and
corrections after sending go back into the system's own portal. That is the pattern to copy.

## Austria / Mittersill (Region Zell am See, Pinzgau)

- Meldegesetz: every guest is registered electronically. Foreign guests give their travel
  document (type, number). The Gästeblatt is signed.
- Mittersill hands out the **M+ Gästekarte** together with the **Guest Mobility Ticket** (public
  transport in all of Land Salzburg, all year since 1 May 2025). It is produced only through the
  electronic registration. In summer it also hands out the **Nationalpark SommerCard**.
- Which system Mittersill uses (feratel directly, or CapCorn like Zell am See-Kaprun) is not
  confirmed. Ask Tourismusverband Mittersill-Hollersbach-Stuhlfelden.
- Digital Guest Mobility Ticket: the registration must carry the guest's own e-mail and the
  privacy consent, and the guest uses the same e-mail in the regional app.

## Germany

- Since BEG IV, German citizens no longer have to fill in the hotel registration form. Kurbeitrag
  and guest card still need the registration under the municipality's statute (KAG). The
  registration stays mandatory in practice.

## Next steps

1. Get the specs: the PMS contact on allgaeu-walser-service.de/gastgeber/pms.html (Tramino), feratel / the tourist office (Deskline), AVS
   through the tourist office.
2. Store the house's system and access IDs (per house; Objekt-ID per unit). Keep the API key in
   `safeStorage` like the mail passwords.
3. One adapter per system: shared core → wire format, send on "Meldeschein", store the returned
   number and PDF, mark `registered_at`.
4. Changes and cancellations: send them where the spec allows; otherwise point to the portal
   (as Smoobu does).
