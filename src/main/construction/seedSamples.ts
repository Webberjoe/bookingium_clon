// Branchenprofil (clone): the wider sample data of the construction edition around the house of
// seedConstruction - ten more projects in every stage, with the companies, customers, sites, people,
// notes, dates, documents and Belege that belong to them. Everything is made up.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { container } from 'tsyringe'
import { db, getSqlite } from '../db'
import { company_member, receipt } from '../db/schema'
import { createGuest } from '../rental/RentalGuestService'
import { createJob } from '../rental/JobService'
import { addDaysIso, EMPTY_GUEST } from '../rental/stay'
import { AppointmentService } from '../services/AppointmentService'
import { CompanyService } from '../services/CompanyService'
import { DocumentService } from '../services/DocumentService'
import { FollowUpService } from '../services/FollowUpService'
import { PersonService } from '../services/PersonService'
import { VenueService } from '../services/VenueService'
import { CreateCompanyInput } from '../api/schemas/company.schema'
import { CreateVenueInput } from '../api/schemas/venue.schema'
import { getStorageBasePath } from '../utils/fileStorage'
import { saveCost, saveNote, saveParty, saveTask } from './ConstructionService'
import type { CostGroup, NoteInput } from './project'

/** Name, trade, place, contact person */
const COMPANIES = [
  ['Atelier Probe', 'Architekt', 'Ulm', 'Lena Probe'],
  ['Tragwerk Test GmbH', 'Tragwerksplanung', 'Neu-Ulm', 'Jonas Test'],
  ['Planwerk Muster', 'TGA-Planung', 'Ulm', 'Mira Muster'],
  ['Rohbau Muster AG', 'Rohbau', 'Ehingen', 'Paul Muster'],
  ['Zimmerei Probe', 'Dach', 'Blaubeuren', 'Ida Probe'],
  ['Zimmerei Beispiel', 'Dach', 'Laupheim', 'Finn Beispiel'],
  ['Fensterbau Beispiel', 'Fenster und Fassade', 'Senden', 'Nora Beispiel'],
  ['Elektro Test', 'Elektro', 'Ulm', 'Emil Test'],
  ['Haustechnik Muster', 'Heizung und Sanitär', 'Neu-Ulm', 'Clara Muster'],
  ['Trockenbau Beispiel', 'Trockenbau', 'Langenau', 'Luis Beispiel'],
  ['Estrich Muster', 'Estrich und Putz', 'Erbach', 'Greta Muster'],
  ['Malerbetrieb Probe', 'Maler', 'Ulm', 'Anton Probe'],
  ['Gartenbau Test', 'Außenanlagen', 'Dornstadt', 'Marie Test'],
  ['Gerüstbau Muster', 'Gerüst', 'Senden', 'Oskar Muster'],
  ['Baustoffe Probe', 'Baustoffhandel', 'Ulm', 'Hanna Probe'],
  ['Aufzug Beispiel', 'Aufzug', 'Augsburg', 'Theo Beispiel']
] as const
type CompanyName = (typeof COMPANIES)[number][0]

const CUSTOMERS = [
  'Familie Muster',
  'Gemeinde Musterdorf',
  'Hausverwaltung Probe',
  'Familie Beispiel',
  'Autohaus Test',
  'Kita-Verein Probe e. V.',
  'Praxis Dr. Muster',
  'Weingut Beispiel',
  'Stadtwerke Musterstadt'
] as const

type Work = readonly [
  name: string,
  phase: string,
  from: number,
  until: number,
  company: CompanyName | null,
  costGroup: CostGroup,
  /** Share of the budget; 0: no cost line */
  share: number
]
/** From and until as shares of the building time; equal ones are a milestone */
const NEW_BUILDING: readonly Work[] = [
  ['Baugenehmigung', 'Planung', 0, 0, null, 700, 0],
  ['Erdarbeiten', 'Rohbau', 0.03, 0.12, 'Rohbau Muster AG', 200, 0.05],
  ['Rohbau', 'Rohbau', 0.13, 0.42, 'Rohbau Muster AG', 300, 0.33],
  ['Dach', 'Gebäudehülle', 0.43, 0.52, 'Zimmerei Beispiel', 300, 0.12],
  ['Fenster einbauen', 'Gebäudehülle', 0.5, 0.58, 'Fensterbau Beispiel', 300, 0.1],
  ['Elektro', 'Ausbau', 0.59, 0.7, 'Elektro Test', 400, 0.1],
  ['Heizung und Sanitär', 'Ausbau', 0.59, 0.73, 'Haustechnik Muster', 400, 0.14],
  ['Putz und Estrich', 'Ausbau', 0.74, 0.88, 'Estrich Muster', 300, 0.09],
  ['Außenanlagen', 'Außenanlagen', 0.86, 0.98, 'Gartenbau Test', 500, 0.07],
  ['Abnahme', 'Abnahme', 1, 1, null, 700, 0]
]
const REFURBISHMENT: readonly Work[] = [
  ['Gerüst stellen', 'Vorbereitung', 0, 0.06, 'Gerüstbau Muster', 300, 0.05],
  ['Rückbau', 'Vorbereitung', 0.07, 0.2, 'Rohbau Muster AG', 200, 0.1],
  ['Leitungen erneuern', 'Ausbau', 0.21, 0.45, 'Haustechnik Muster', 400, 0.25],
  ['Elektro erneuern', 'Ausbau', 0.3, 0.48, 'Elektro Test', 400, 0.16],
  ['Fenster tauschen', 'Gebäudehülle', 0.35, 0.5, 'Fensterbau Beispiel', 300, 0.18],
  ['Trockenbau', 'Ausbau', 0.51, 0.72, 'Trockenbau Beispiel', 300, 0.14],
  ['Malerarbeiten', 'Ausbau', 0.73, 0.94, 'Malerbetrieb Probe', 300, 0.12],
  ['Abnahme', 'Abnahme', 1, 1, null, 700, 0]
]

type Project = {
  name: string
  customer: (typeof CUSTOMERS)[number]
  city: string
  work: readonly Work[]
  /** Begins and ends this many days from today */
  from: number
  until: number
  /** The customer's price in whole euros, net */
  price: number
  /** Days the running work is behind */
  behind?: number
  pending?: true
}
const PROJECTS: readonly Project[] = [
  {
    name: 'Einfamilienhaus Am Hang',
    customer: 'Familie Muster',
    city: 'Blaustein',
    work: NEW_BUILDING,
    from: -190,
    until: 95,
    price: 545_000
  },
  {
    name: 'Bauhof Musterdorf',
    customer: 'Gemeinde Musterdorf',
    city: 'Musterdorf',
    work: NEW_BUILDING,
    from: -95,
    until: 240,
    price: 1_280_000,
    behind: 9
  },
  {
    name: 'Sanierung Marktplatz 7',
    customer: 'Hausverwaltung Probe',
    city: 'Ulm',
    work: REFURBISHMENT,
    from: -70,
    until: 40,
    price: 386_000
  },
  {
    name: 'Anbau Familie Beispiel',
    customer: 'Familie Beispiel',
    city: 'Erbach',
    work: NEW_BUILDING,
    from: -30,
    until: 130,
    price: 164_000
  },
  {
    name: 'Ausstellungshalle Autohaus',
    customer: 'Autohaus Test',
    city: 'Neu-Ulm',
    work: NEW_BUILDING,
    from: 21,
    until: 260,
    price: 910_000
  },
  {
    name: 'Kita Regenbogen, Umbau',
    customer: 'Kita-Verein Probe e. V.',
    city: 'Langenau',
    work: REFURBISHMENT,
    from: -24,
    until: 62,
    price: 248_000,
    behind: 4
  },
  {
    name: 'Praxisräume Nordstraße',
    customer: 'Praxis Dr. Muster',
    city: 'Ulm',
    work: REFURBISHMENT,
    from: 9,
    until: 78,
    price: 137_000
  },
  {
    name: 'Weinkeller Erweiterung',
    customer: 'Weingut Beispiel',
    city: 'Beilstein',
    work: NEW_BUILDING,
    from: 60,
    until: 290,
    price: 472_000,
    pending: true
  },
  {
    name: 'Umspannwerk, Betriebsgebäude',
    customer: 'Stadtwerke Musterstadt',
    city: 'Musterstadt',
    work: NEW_BUILDING,
    from: -300,
    until: -14,
    price: 688_000
  },
  {
    name: 'Treppenhaus Lindenstraße',
    customer: 'Hausverwaltung Probe',
    city: 'Ulm',
    work: REFURBISHMENT,
    from: -150,
    until: -62,
    price: 74_000
  }
]

const mail = (name: string): string =>
  `info@${name
    .toLowerCase()
    .replace(/[äöüß]/g, (letter) => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[letter]!)
    .replace(/[^a-z]+/g, '-')
    .replace(/^-|-$/g, '')}.example.test`

export async function seedSamples(today: string, house: number): Promise<void> {
  const day = (offset: number): string => addDaysIso(today, offset)
  const sqlite = getSqlite()
  const files = mkdtempSync(join(tmpdir(), 'bookingium-beispiel-'))
  try {
    // ---------- companies with a contact person ----------
    const companyIds = new Map<string, number>()
    const persons: number[] = []
    for (const [index, [name, trade, city, contact]] of COMPANIES.entries()) {
      const phone = `0731 000${String(index + 10)}`
      const { id } = await container.resolve(CompanyService).createCompany(
        CreateCompanyInput.parse({
          name,
          notes: trade,
          address: { street: 'Gewerbestraße', streetNumber: `${index + 1}`, city },
          contact: { email: mail(name), phone }
        })
      )
      companyIds.set(name, id)
      const [firstName, lastName] = contact.split(' ')
      const person = await container.resolve(PersonService).createPerson({
        firstName,
        lastName,
        birthday: null,
        notes: null,
        contact: { email: '', phone, mobilePhone: '', homepage: '' }
      })
      persons.push(person.id)
      db.insert(company_member)
        .values({ company_id: id, person_id: person.id, role: 'Ansprechpartner' })
        .run()
    }

    // ---------- customers, sites, projects ----------
    const customerIds = new Map<string, number>()
    for (const [index, name] of CUSTOMERS.entries()) {
      const guest = await createGuest({
        ...EMPTY_GUEST,
        name,
        street: `Kundenweg ${index + 1}`,
        zipCode: '89073',
        city: 'Ulm',
        phone: `0731 001${String(index + 10)}`,
        email: mail(name)
      })
      customerIds.set(name, guest.id)
    }
    // The invoices of seedFinance were written to these names
    sqlite.exec(
      `UPDATE invoice_party_snapshot SET source_band_id =
         (SELECT b.id FROM band b WHERE b.name = invoice_party_snapshot.legal_name)`
    )
    const site = async (name: string, city: string): Promise<number> =>
      (
        await container.resolve(VenueService).createVenue(
          CreateVenueInput.parse({
            name: `Baustelle ${name}`,
            address: { street: 'Baustraße', streetNumber: '1', city }
          })
        )
      ).id
    const setSite = sqlite.prepare('UPDATE deal_memo SET venue_id = ? WHERE id = ?')
    setSite.run(await site('Lindenhof', 'Ulm'), house)

    const projects = new Map<string, number>()
    const taskIds = new Map<string, number>()
    const partyIds = new Map<string, number>()
    const costIds = new Map<string, number>()
    for (const project of PROJECTS) {
      const { id: projectId } = await createJob({
        name: project.name,
        date: day(project.from),
        endDate: day(project.until),
        startTime: '',
        endTime: '',
        customerId: customerIds.get(project.customer)!,
        venueId: await site(project.name, project.city),
        status: project.pending ? 'pending' : 'confirmed',
        notes: '',
        priceCents: project.price * 100
      })
      projects.set(project.name, projectId)
      const party = (
        name: string,
        role: string,
        parentId: number | null,
        companyId: number | null = companyIds.get(name) ?? null
      ): number => {
        const id = saveParty({
          id: null,
          projectId,
          parentId,
          name,
          role,
          companyId,
          phone: '',
          email: ''
        })
        partyIds.set(`${project.name}/${name}`, id)
        return id
      }
      const owner = party(project.customer, 'Bauherr', null)
      party('Atelier Probe', 'Architekt', owner)
      const manager = party(
        project.from % 2 === 0 ? 'Alex Muster' : 'Robin Test',
        'Bauleitung',
        owner
      )

      const length = project.until - project.from
      const budget = Math.round(project.price * 0.86)
      let before: number | null = null
      for (const [name, phase, from, until, company, costGroup, share] of project.work) {
        const partyId =
          company === null
            ? null
            : (partyIds.get(`${project.name}/${company}`) ??
              party(company, COMPANIES.find(([known]) => known === company)![1], manager))
        const start = project.from + Math.round(length * from)
        const end = project.from + Math.round(length * until)
        const behind = project.behind ?? 0
        const isDone = end + behind < 0
        const isRunning = !isDone && start <= 0
        const passed = (-start - behind) / Math.max(1, end - start)
        const id: number = saveTask({
          id: null,
          projectId,
          name,
          phase,
          milestone: from === until,
          plannedStart: day(start),
          plannedEnd: day(end),
          actualStart: isDone || isRunning ? day(start) : null,
          actualEnd: isDone ? day(end) : null,
          expectedStart: null,
          expectedEnd: isRunning && behind > 0 ? day(end + behind) : null,
          progress: isDone
            ? 100
            : isRunning
              ? Math.min(90, Math.max(5, Math.round(passed * 20) * 5))
              : 0,
          predecessorIds: before === null ? [] : [before],
          partyId
        })
        taskIds.set(`${project.name}/${name}`, id)
        before = id
        if (share === 0) continue
        const budgetCents = Math.round(budget * share) * 100
        // Awarded once the work is six weeks away, a little below the budget
        const contractCents = start < 42 && !project.pending ? Math.round(budgetCents * 0.96) : null
        const billed = isDone ? 1 : isRunning ? Math.floor(Math.max(0, passed) * 4) / 4 : 0
        const cost = saveCost({
          id: null,
          projectId,
          costGroup,
          name,
          phase,
          budgetCents,
          contractCents,
          changeCents: 0,
          billedCents: Math.round((contractCents ?? 0) * Math.min(1, billed)),
          settled: isDone && end < -60,
          partyId
        })
        costIds.set(`${project.name}/${name}`, cost)
      }
    }

    // The people of the first house and of the Bauherren are the same companies
    sqlite.exec(
      `UPDATE build_party SET company_id = (SELECT c.id FROM company c WHERE c.name = build_party.name)
       WHERE project_id IS NOT NULL AND company_id IS NULL`
    )

    // ---------- notes ----------
    const note = (
      title: string,
      offset: number,
      project: string | null,
      more: Partial<NoteInput> = {}
    ): number =>
      saveNote({
        id: null,
        projectId: project === null ? null : projects.get(project)!,
        day: day(offset),
        kind: 'note',
        title,
        text: '',
        todo: false,
        dueDate: null,
        taskId: null,
        costId: null,
        partyId: null,
        companyId: null,
        customerId: null,
        ...more
      })
    const due = (offset: number): Partial<NoteInput> => ({ todo: true, dueDate: day(offset) })
    const task = (project: string, name: string) => ({ taskId: taskIds.get(`${project}/${name}`)! })
    const who = (project: string, name: CompanyName) => ({
      partyId: partyIds.get(`${project}/${name}`)!
    })
    note('Musterfliesen aussuchen', -6, 'Einfamilienhaus Am Hang', {
      ...due(5),
      text: 'Die Bauherren kommen in den Ausstellungsraum. Zwei Muster für das Bad vorlegen.'
    })
    note('Steckdosen im Wohnzimmer verschoben', -8, 'Einfamilienhaus Am Hang', {
      kind: 'decision',
      text: 'Zwei Dosen wandern an die Südwand. Kein Mehrpreis.',
      ...task('Einfamilienhaus Am Hang', 'Elektro'),
      ...who('Einfamilienhaus Am Hang', 'Elektro Test')
    })
    note('Baubesprechung Bauhof', -5, 'Bauhof Musterdorf', {
      kind: 'meeting',
      text: 'Beton kam an zwei Tagen zu spät. Der Rohbau holt eine Woche nicht auf, das Dach rückt nach.',
      ...task('Bauhof Musterdorf', 'Rohbau')
    })
    note('Neuen Termin mit der Zimmerei abstimmen', -5, 'Bauhof Musterdorf', {
      ...due(2),
      ...task('Bauhof Musterdorf', 'Dach'),
      ...who('Bauhof Musterdorf', 'Zimmerei Beispiel')
    })
    note('Wasserfleck im 2. OG', -3, 'Sanierung Marktplatz 7', {
      kind: 'defect',
      ...due(-1),
      text: 'Unter dem Badfenster, etwa handgroß. Anschluss prüfen, bevor der Trockenbau schließt.',
      ...who('Sanierung Marktplatz 7', 'Haustechnik Muster')
    })
    note('Mieter über Wasserabstellung informieren', -2, 'Sanierung Marktplatz 7', due(4))
    note('Bautagebuch', -1, 'Sanierung Marktplatz 7', {
      kind: 'diary',
      text: '5 Trockenbauer, 1 Elektriker. Wände im 1. OG beplankt.',
      ...task('Sanierung Marktplatz 7', 'Trockenbau')
    })
    note('Bodengutachten liegt vor', -20, 'Anbau Familie Beispiel', {
      text: 'Tragfähig ab 80 cm. Die Gründung bleibt wie geplant.',
      ...task('Anbau Familie Beispiel', 'Erdarbeiten')
    })
    note('Grenzabstand mit dem Nachbarn klären', -4, 'Anbau Familie Beispiel', due(8))
    note('Angebote Stahlbau vergleichen', -2, 'Ausstellungshalle Autohaus', due(12))
    note('Lärm nur bis 12 Uhr', -14, 'Kita Regenbogen, Umbau', {
      kind: 'decision',
      text: 'Schlafenszeit der Kinder. Laute Arbeiten am Vormittag, leise am Nachmittag.'
    })
    note('Staubschutzwand fehlt im Flur', -1, 'Kita Regenbogen, Umbau', {
      kind: 'defect',
      ...due(1),
      ...who('Kita Regenbogen, Umbau', 'Rohbau Muster AG')
    })
    note('Schlüssel für die Praxis abholen', 0, 'Praxisräume Nordstraße', due(7))
    note('Förderantrag nachfragen', -9, 'Weinkeller Erweiterung', due(16))
    note('Schlussrechnung stellen', -10, 'Umspannwerk, Betriebsgebäude', due(3))
    note('Neue Preisliste ab nächstem Monat', -7, null, {
      companyId: companyIds.get('Baustoffe Probe')!,
      text: 'Beton und Stahl steigen, Dämmung bleibt. Größere Mengen vorher abrufen.'
    })
    note('Rahmenvertrag Gerüst verlängern', -11, null, {
      ...due(20),
      companyId: companyIds.get('Gerüstbau Muster')!
    })
    note('Zahlt oft spät, Abschläge früher stellen', -30, null, {
      customerId: customerIds.get('Hausverwaltung Probe')!
    })

    // ---------- dates and follow-ups ----------
    const appointment = (
      title: string,
      offset: number,
      startTime: string,
      endTime: string,
      project: string,
      place = 'Baustelle'
    ): void =>
      void container.resolve(AppointmentService).create({
        title,
        startDate: day(offset),
        startTime,
        endDate: day(offset),
        endTime,
        place,
        reminderMinutes: null,
        record: { type: 'event', id: projects.get(project) ?? house }
      })
    appointment('Baubesprechung', 1, '08:00', '09:00', 'Mehrfamilienhaus Lindenhof')
    appointment('Baubesprechung', 8, '08:00', '09:00', 'Mehrfamilienhaus Lindenhof')
    appointment('Baubesprechung Bauhof', 2, '10:00', '11:00', 'Bauhof Musterdorf')
    appointment('Begehung mit dem Elektriker', 3, '13:30', '14:30', 'Einfamilienhaus Am Hang')
    appointment(
      'Bemusterung Bad',
      5,
      '16:00',
      '17:30',
      'Einfamilienhaus Am Hang',
      'Ausstellung Ulm'
    )
    appointment('Begehung mit der Kita-Leitung', 4, '12:30', '13:15', 'Kita Regenbogen, Umbau')
    appointment(
      'Vergabegespräch Stahlbau',
      13,
      '09:00',
      '11:00',
      'Ausstellungshalle Autohaus',
      'Büro'
    )
    appointment('Übergabe der Räume', 9, '09:30', '10:30', 'Praxisräume Nordstraße')
    appointment('Prüfung Brandschutz', 16, '11:00', '12:00', 'Sanierung Marktplatz 7')
    appointment('Rohbauabnahme', -6, '10:00', '11:30', 'Anbau Familie Beispiel')
    const followUp = (
      text: string,
      offset: number,
      record: { type: 'event' | 'company' | 'band'; id: number }
    ): void =>
      void container.resolve(FollowUpService).create({ dueDate: day(offset), note: text, record })
    const company = (name: CompanyName) => ({ type: 'company' as const, id: companyIds.get(name)! })
    followUp('Angebot Aufzug nachfassen', 2, company('Aufzug Beispiel'))
    followUp('Freistellungsbescheinigung anfordern', 6, company('Trockenbau Beispiel'))
    followUp('Offene Rechnung ansprechen', 1, {
      type: 'band',
      id: customerIds.get('Hausverwaltung Probe')!
    })
    followUp('Zusage für den Weinkeller?', 10, {
      type: 'event',
      id: projects.get('Weinkeller Erweiterung')!
    })

    // ---------- documents and Belege ----------
    const pdf = async (name: string): Promise<string> => {
      const doc = await PDFDocument.create()
      const page = doc.addPage([595, 842])
      const font = await doc.embedFont(StandardFonts.Helvetica)
      page.drawText(name, { x: 60, y: 760, size: 20, font })
      page.drawText('Beispieldokument, alle Angaben erfunden.', { x: 60, y: 730, size: 11, font })
      const path = join(files, `${name}.pdf`)
      writeFileSync(path, await doc.save())
      return path
    }
    const upload = async (
      name: string,
      ownerType: 'event' | 'company' | 'band',
      ownerId: number,
      documentType: 'contract' | 'invoice' | 'other' = 'other'
    ): Promise<void> =>
      void (await container
        .resolve(DocumentService)
        .upload({ sourcePath: await pdf(name), ownerType, ownerId, documentType }))
    await upload('Bauvertrag', 'event', house, 'contract')
    await upload('Baugenehmigung', 'event', house)
    await upload('Grundrisse EG bis 3. OG', 'event', house)
    for (const name of ['Bauhof Musterdorf', 'Sanierung Marktplatz 7', 'Einfamilienhaus Am Hang']) {
      await upload('Bauvertrag', 'event', projects.get(name)!, 'contract')
      await upload('Leistungsverzeichnis', 'event', projects.get(name)!)
    }
    for (const name of ['Rohbau Muster AG', 'Elektro Test', 'Haustechnik Muster'] as const) {
      await upload('Freistellungsbescheinigung', 'company', companyIds.get(name)!)
    }
    await upload('Rahmenvereinbarung', 'band', customerIds.get('Hausverwaltung Probe')!, 'contract')

    mkdirSync(join(getStorageBasePath(), 'receipts'), { recursive: true })
    const receiptPath = join(getStorageBasePath(), 'receipts', 'beispiel.pdf')
    const sheet = await PDFDocument.create()
    sheet.addPage([595, 842]).drawText('Beispielbeleg, alle Angaben erfunden.', {
      x: 60,
      y: 760,
      size: 14,
      font: await sheet.embedFont(StandardFonts.Helvetica)
    })
    writeFileSync(receiptPath, await sheet.save())
    // Two invoices of Auftragnehmer that no cost line has yet
    for (const [supplier, reference, offset, cents] of [
      ['Fensterbau Beispiel', 'FB-207', -3, 1_428_000],
      ['Elektro Test', 'ET-0093', -2, 595_000]
    ] as const) {
      db.insert(receipt)
        .values({
          receipt_date: day(offset),
          amount_cents: cents,
          supplier_name: supplier,
          supplier_company_id: companyIds.get(supplier),
          reference,
          file_name: 'beispiel.pdf',
          file_path: 'receipts/beispiel.pdf',
          file_size: 1
        })
        .run()
    }
  } finally {
    rmSync(files, { recursive: true, force: true })
  }
}
