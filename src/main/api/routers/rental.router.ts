import {
  cleaningPlan,
  copyCosts,
  deleteCost,
  listCosts,
  markCleaned,
  saveCost,
  yearReport
} from '../../rental/RentalReportService'
import { RentalCostInput } from '../../rental/costs'
import { initTRPC, TRPCError } from '@trpc/server'
import { readSourceFile } from '../sourceFiles'
import { ReceiptSource } from '../schemas/receipt.schema'
import { pdfText } from '../../einvoice/pdfText'
import { z } from 'zod'
import { BrowserWindow, dialog, shell } from 'electron'
import { localIsoDate } from '../../utils/localDate'
import { RentalBlockInput, RentalFeedInput } from '../../rental/availability'
import {
  calendarExport,
  checkCalendarLink,
  deleteBlock,
  deleteFeed,
  listBlocks,
  listFeeds,
  keepPortalBooking,
  portalGaps,
  portalLosses,
  refreshFeeds,
  saveBlock,
  saveFeed,
  setCalendarFolder
} from '../../rental/RentalCalendarService'
import { createJob, repeatJob, setJobLines, updateJob } from '../../rental/JobService'
import { getJobDetails } from '../../rental/jobDetails'
import { JobInput, JobLine, MAX_REPEATS, NewJobInput } from '../../rental/job'
import { letterOf } from '../../rental/LetterService'
import {
  quoteStay,
  nightsBetween,
  RentalBookingInput,
  RentalGuestInput,
  RentalPriceParts,
  RentalSetupInput,
  RentalStayDetails,
  RentalStayInput,
  RentalUnitDetails,
  RentalUnitEdit,
  RentalUnitInput
} from '../../rental/stay'
import {
  createGuest,
  deleteGuest,
  getGuest,
  listGuests,
  saveGuest
} from '../../rental/RentalGuestService'
import {
  createUnit,
  deleteUnit,
  updateUnit,
  cancelBooking,
  createBooking,
  keepOriginal,
  matchConfirmation,
  setup,
  setupState,
  updateBooking,
  updateFromConfirmation
} from '../../rental/RentalBookingService'
import { refillBookings, refillCandidates } from '../../rental/confirmationRefill'
import {
  conflictsOf,
  jobVatRate,
  findConflicts,
  getStay,
  getUnit,
  getUnitDetails,
  listUnits,
  saveUnitDetails,
  invoiceLines,
  listDepartures,
  markStay,
  occupancy,
  quoteOf,
  registrationGapsOf,
  saveStay,
  saveStayDetails,
  saveUnit,
  setPrice,
  settleArrivalTime,
  unitLimits
} from '../../rental/RentalStayService'

// Branchenprofil (clone): the stay of a booking and the price list of a unit in the rental
// edition (src/main/rental)

const t = initTRPC.create()
const Id = z.number().int().positive()

export const rentalRouter = t.router({
  /** The stay of a booking, null while none is stored */
  getStay: t.procedure.input(Id).query(({ input }) => getStay(input)),

  saveStay: t.procedure
    .input(z.object({ dealMemoId: Id, stay: RentalStayInput }))
    .mutation(({ input }) => saveStay(input.dealMemoId, input.stay)),

  /** What a stay still lacks for the Meldeschein; null without a stay */
  registrationGaps: t.procedure.input(Id).query(({ input }) => registrationGapsOf(input)),

  /** Arrival time, Meldeschein details, commission and cancellation fee of a stay */
  saveStayDetails: t.procedure
    .input(z.object({ dealMemoId: Id, details: RentalStayDetails }))
    .mutation(({ input }) => saveStayDetails(input.dealMemoId, input.details)),

  /** The arrival time counts as agreed (ticked from the dashboard) */
  settleArrivalTime: t.procedure.input(Id).mutation(({ input }) => settleArrivalTime(input)),

  /** The lines, period and recipient of a booking's invoice; null without a stay */
  invoiceLines: t.procedure.input(Id).query(({ input }) => invoiceLines(input)),

  /** Every unit and its bookings from..to, for the occupancy plan */
  occupancy: t.procedure
    .input(z.object({ from: z.iso.date(), to: z.iso.date() }))
    .query(({ input }) => occupancy(input.from, input.to)),

  /** Meldeschein filled in / blocked in or freed in the other channels: the day, null to clear */
  markStay: t.procedure
    .input(
      z.object({
        dealMemoId: Id,
        what: z.enum(['registered', 'blocked', 'released']),
        day: z.iso.date().nullable()
      })
    )
    .mutation(({ input }) => markStay(input.dealMemoId, input.what, input.day)),

  /** Which unit is to be cleaned when, by departure day */
  cleaning: t.procedure
    .input(z.object({ from: z.iso.date(), to: z.iso.date() }))
    .query(({ input }) => cleaningPlan(input.from, input.to)),
  markCleaned: t.procedure
    .input(z.object({ dealMemoId: Id, done: z.boolean() }))
    .mutation(({ input }) => markCleaned(input.dealMemoId, input.done)),

  /** Nights, revenue and Kurbeitrag of a year per unit */
  yearReport: t.procedure
    .input(z.number().int().min(2000).max(2100))
    .query(({ input }) => yearReport(input)),

  /** What a year costs beyond the commission, taken off in the report */
  costs: t.procedure.input(RentalCostInput.shape.year).query(({ input }) => listCosts(input)),
  saveCost: t.procedure.input(RentalCostInput).mutation(({ input }) => saveCost(input)),
  deleteCost: t.procedure.input(Id).mutation(({ input }) => deleteCost(input)),
  copyCosts: t.procedure
    .input(RentalCostInput.shape.year)
    .mutation(({ input }) => copyCosts(input)),

  /** The price of a booking's stay by its unit's price list */
  quote: t.procedure.input(Id).query(({ input }) => quoteOf(input)),

  /** A job of the general edition: days, times and offer lines, and the same job on other days */
  job: t.procedure.input(Id).query(({ input }) => getJobDetails(input)),
  createJob: t.procedure.input(NewJobInput).mutation(({ input }) => createJob(input)),
  updateJob: t.procedure
    .input(z.object({ dealMemoId: Id, job: JobInput }))
    .mutation(({ input }) => updateJob(input.dealMemoId, input.job)),
  setJobLines: t.procedure
    .input(z.object({ dealMemoId: Id, lines: JobLine.array().max(100) }))
    .mutation(({ input }) => setJobLines(input.dealMemoId, input.lines)),
  repeatJob: t.procedure
    .input(z.object({ dealMemoId: Id, dates: z.iso.date().array().min(1).max(MAX_REPEATS) }))
    .mutation(({ input }) => repeatJob(input.dealMemoId, input.dates)),

  /** Every stored departure, for the calendar and the booking list */
  departures: t.procedure.query(() => listDepartures()),

  /** Bookings of the same unit that share a night with a stored booking */
  conflictsOf: t.procedure.input(Id).query(({ input }) => conflictsOf(input)),

  /** Bookings of a unit that share a night with the given dates (before a booking exists) */
  findConflicts: t.procedure
    .input(
      z.object({
        venueId: Id,
        arrival: z.iso.date(),
        departure: z.iso.date(),
        excludeId: Id.optional()
      })
    )
    .query(({ input }) => findConflicts(input)),

  /** The unit's size and whether pets may come, for the warnings of the stay form */
  unitLimits: t.procedure.input(Id).query(({ input }) => unitLimits(input)),

  /** The price list of a unit (defaults while none is stored) */
  getUnit: t.procedure.input(Id).query(({ input }) => getUnit(input)),

  /**
   * A booking with its stay in one step: unit, dates, guest, guests, channel, price. `original`:
   * the letter it was read from, kept with it; `updateId`: a stored booking takes the letter's data
   */
  createBooking: t.procedure
    .input(
      RentalBookingInput.extend({
        original: ReceiptSource.optional(),
        updateId: Id.optional()
      })
    )
    .mutation(async ({ input: { original, updateId, ...input } }) => {
      const booking = updateId
        ? await updateFromConfirmation(updateId, input)
        : await createBooking(input)
      const originalKept = original ? await keepOriginal(booking.id, original) : true
      return { ...booking, originalKept }
    }),

  /** The booking in a mail's PDF and whether it is stored already; null: no confirmation */
  checkConfirmation: t.procedure.input(ReceiptSource).query(async ({ input }) => {
    const { bytes } = await readSourceFile(input, ['pdf'], 'Bitte eine PDF-Datei wählen.')
    return matchConfirmation(await pdfText(bytes))
  }),

  /** Bookings imported before the reader knew portal, pets and Kurbeitrag */
  refillCandidates: t.procedure.query(() => refillCandidates()),

  /** Completes them from the letters in the mailbox */
  refillBookings: t.procedure.mutation(() => refillBookings()),

  /** Shows a picked confirmation in the PDF program, to compare while entering */
  openConfirmation: t.procedure.input(z.string().min(1)).mutation(async ({ input }) => {
    await readSourceFile({ kind: 'file', path: input }, ['pdf'], 'Bitte eine PDF-Datei wählen.')
    const error = await shell.openPath(input)
    if (error) throw new TRPCError({ code: 'BAD_REQUEST', message: error })
  }),

  /** A Buchungsbestätigung (PDF letter, a file or a mail attachment) read into a draft booking */
  readConfirmation: t.procedure.input(ReceiptSource).mutation(async ({ input }) => {
    const { bytes } = await readSourceFile(input, ['pdf'], 'Bitte eine PDF-Datei wählen.')
    const found = matchConfirmation(await pdfText(bytes))
    if (!found) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'In der Datei wurde keine Buchung mit Unterkunft und Zeitraum gefunden.'
      })
    }
    return found
  }),

  /** The VAT rate a new job gets (general edition), by the own company's country and regime */
  jobVatRate: t.procedure.query(() => jobVatRate()),

  /** Another unit, dates or guest for a booking, with its stay; a price to ask about, or null */
  updateBooking: t.procedure
    .input(
      z.object({
        dealMemoId: Id,
        venueId: Id,
        arrival: z.iso.date(),
        guestId: Id,
        stay: RentalStayInput
      })
    )
    .mutation(({ input }) => updateBooking(input)),

  /** Cancels a booking, with its fee (gross, cents) or none */
  cancelBooking: t.procedure
    .input(
      z.object({ dealMemoId: Id, feeCents: z.number().int().min(0).max(100_000_000).nullable() })
    )
    .mutation(({ input }) => cancelBooking(input.dealMemoId, input.feeCents || null)),

  /** What the guest pays (gross, cents), null to clear it; with the pets' part and Kurbeitrag */
  setPrice: t.procedure
    .input(
      z.object({
        dealMemoId: Id,
        grossCents: z.number().int().min(0).max(100_000_000).nullable(),
        parts: RentalPriceParts.optional()
      })
    )
    .mutation(({ input }) => setPrice(input.dealMemoId, input.grossCents, input.parts)),

  /** The price of a stay that is not stored yet, by the unit's price list */
  quoteFor: t.procedure
    .input(
      RentalStayInput.pick({ adults: true, childrenAges: true, pets: true }).extend({
        venueId: Id,
        arrival: z.iso.date(),
        departure: z.iso.date()
      })
    )
    .query(({ input }) =>
      quoteStay(
        input,
        input.arrival,
        Math.max(0, nightsBetween(input.arrival, input.departure)),
        getUnit(input.venueId)
      )
    ),

  guests: t.procedure.query(() => listGuests()),
  getGuest: t.procedure.input(Id).query(({ input }) => getGuest(input)),
  /** A booking's or job's letter: Buchungsbestätigung, Angebot, Auftragsbestätigung */
  letter: t.procedure.input(Id).query(({ input }) => letterOf(input)),
  createGuest: t.procedure.input(RentalGuestInput).mutation(({ input }) => createGuest(input)),
  saveGuest: t.procedure
    .input(z.object({ id: Id, guest: RentalGuestInput, notes: z.string().max(4000).optional() }))
    .mutation(({ input }) => saveGuest(input.id, input.guest, input.notes)),
  deleteGuest: t.procedure.input(Id).mutation(({ input }) => deleteGuest(input)),

  /** What is set up already (units, prices, own data, bookings) */
  setupState: t.procedure.query(() => setupState()),
  setup: t.procedure.input(RentalSetupInput).mutation(({ input }) => setup(input)),

  /** A unit with its name, kind, description and address */
  createUnit: t.procedure.input(RentalUnitEdit).mutation(({ input }) => createUnit(input)),
  updateUnit: t.procedure
    .input(z.object({ venueId: Id, unit: RentalUnitEdit }))
    .mutation(({ input }) => updateUnit(input.venueId, input.unit)),
  deleteUnit: t.procedure.input(Id).mutation(({ input }) => deleteUnit(input)),

  /** Every unit with its description */
  units: t.procedure.query(() => listUnits()),

  /** A unit's description: size, rooms, who fits, equipment, times */
  getUnitDetails: t.procedure.input(Id).query(({ input }) => getUnitDetails(input)),
  saveUnitDetails: t.procedure
    .input(z.object({ venueId: Id, details: RentalUnitDetails }))
    .mutation(({ input }) => saveUnitDetails(input.venueId, input.details)),

  /** Blocked periods (Sperrzeiten) of a unit from today on */
  blocks: t.procedure
    .input(Id)
    .query(({ input }) => listBlocks(localIsoDate(), '9999-12-31', input)),
  saveBlock: t.procedure.input(RentalBlockInput).mutation(({ input }) => saveBlock(input)),
  deleteBlock: t.procedure.input(Id).mutation(({ input }) => deleteBlock(input)),

  /** The portals' calendars, read: addresses, what they report beyond the bookings here */
  feeds: t.procedure.query(() => listFeeds()),
  saveFeed: t.procedure.input(RentalFeedInput).mutation(({ input }) => saveFeed(input)),
  deleteFeed: t.procedure.input(Id).mutation(({ input }) => deleteFeed(input)),
  refreshFeeds: t.procedure.mutation(() => refreshFeeds()),
  portalGaps: t.procedure.query(() => portalGaps(localIsoDate())),

  /** Bookings a portal does not list any more, and the answer that one stands */
  portalLosses: t.procedure.query(() => portalLosses(localIsoDate())),
  keepPortalBooking: t.procedure.input(Id).mutation(({ input }) => keepPortalBooking(input)),

  /** The calendars for the portals, written: the folder, and the address behind a share link */
  calendarExport: t.procedure.query(() => calendarExport()),
  chooseCalendarFolder: t.procedure.mutation(async () => {
    const owner = BrowserWindow.getFocusedWindow()
    const options: Electron.OpenDialogOptions = {
      title: 'Ordner für die Kalenderdateien wählen',
      properties: ['openDirectory', 'createDirectory']
    }
    const result = owner
      ? await dialog.showOpenDialog(owner, options)
      : await dialog.showOpenDialog(options)
    if (!result.canceled && result.filePaths[0]) setCalendarFolder(result.filePaths[0])
    return calendarExport()
  }),
  stopCalendarExport: t.procedure.mutation(() => setCalendarFolder('')),
  checkCalendarLink: t.procedure
    .input(z.object({ venueId: Id, link: z.string().max(2000) }))
    .mutation(({ input }) => checkCalendarLink(input.venueId, input.link)),

  saveUnit: t.procedure
    .input(z.object({ venueId: Id, unit: RentalUnitInput }))
    .mutation(({ input }) => saveUnit(input.venueId, input.unit))
})
