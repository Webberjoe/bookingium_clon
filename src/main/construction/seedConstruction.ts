// Branchenprofil (clone): demo data of the construction edition - a house being built around today,
// one trade late and one over budget, and a second project about to begin. Development, e2e and the
// sample data the user can open (app/workspace.ts).

import { createGuest } from '../rental/RentalGuestService'
import { createJob } from '../rental/JobService'
import { setup } from '../rental/RentalBookingService'
import { addDaysIso, EMPTY_GUEST } from '../rental/stay'
import { localIsoDate } from '../utils/localDate'
import { saveCost, saveInvoice, saveNote, saveParty, saveTask } from './ConstructionService'
import { seedSamples } from './seedSamples'
import { seedFinance } from '../finance/seedFinance'
import type { CostGroup, CostInput, NoteInput, TaskInput } from './project'

export async function seedConstruction(): Promise<void> {
  const today = localIsoDate()
  const day = (offset: number): string => addDaysIso(today, offset)
  await setup({
    host: {
      ...EMPTY_GUEST,
      name: 'Bauleitung Beispiel',
      street: 'Musterstraße 1',
      zipCode: '89073',
      city: 'Ulm',
      email: 'info@bauleitung-beispiel.example.test'
    },
    units: [],
    channels: ['direct'],
    commissionPercent: null
  })
  const client = await createGuest({
    ...EMPTY_GUEST,
    name: 'Wohnbau Muster GmbH',
    street: 'Beispielweg 5',
    zipCode: '89077',
    city: 'Ulm',
    email: 'bau@wohnbau-muster.example.test'
  })
  const job = async (name: string, from: number, until: number, priceCents: number) =>
    (
      await createJob({
        name,
        date: day(from),
        endDate: day(until),
        startTime: '',
        endTime: '',
        customerId: client.id,
        venueId: null,
        status: 'confirmed',
        notes: '',
        priceCents
      })
    ).id
  const projectId = await job('Mehrfamilienhaus Lindenhof', -120, 210, 14_800_000)
  const second = await job('Dachaufstockung Schulstraße', 28, 160, 3_900_000)

  const party = (
    name: string,
    role: string,
    parentId: number | null,
    project: number | null = projectId
  ): number =>
    saveParty({
      id: null,
      projectId: project,
      parentId,
      name,
      role,
      companyId: null,
      phone: '',
      email: ''
    })
  const owner = party('Wohnbau Muster GmbH', 'Bauherr', null)
  const architect = party('Atelier Probe', 'Architekt', owner)
  const manager = party('Jana Beispiel', 'Bauleitung', owner)
  party('Tragwerk Test GmbH', 'Tragwerksplanung', architect)
  party('Planwerk Muster', 'TGA-Planung', architect)
  const shell = party('Rohbau Muster AG', 'Rohbau', manager)
  const roof = party('Zimmerei Probe', 'Dach', manager)
  const windows = party('Fensterbau Beispiel', 'Fenster und Fassade', manager)
  const electric = party('Elektro Test', 'Elektro', manager)
  const plumbing = party('Haustechnik Muster', 'Heizung und Sanitär', manager)

  const head = party('Kim Beispiel', 'Geschäftsführung', null, null)
  const site = party('Jana Beispiel', 'Oberbauleitung', head, null)
  party('Toni Probe', 'Kalkulation und Einkauf', head, null)
  party('Alex Muster', 'Bauleitung Hochbau', site, null)
  party('Robin Test', 'Bauleitung Ausbau', site, null)

  const task = (
    name: string,
    phase: string,
    [from, until]: [number, number],
    more: Partial<TaskInput> = {}
  ): number =>
    saveTask({
      id: null,
      projectId,
      name,
      phase,
      milestone: false,
      plannedStart: day(from),
      plannedEnd: day(until),
      actualStart: null,
      actualEnd: null,
      progress: 0,
      expectedStart: null,
      expectedEnd: null,
      predecessorIds: [],
      partyId: null,
      ...more
    })
  const done = (from: number, until: number): Partial<TaskInput> => ({
    actualStart: day(from),
    actualEnd: day(until),
    progress: 100
  })
  const running = (from: number, progress: number): Partial<TaskInput> => ({
    actualStart: day(from),
    progress
  })
  const permit = task('Baugenehmigung', 'Planung', [-120, -120], {
    milestone: true,
    ...done(-118, -118)
  })
  const pit = task('Baugrube und Gründung', 'Rohbau', [-112, -85], {
    predecessorIds: [permit],
    partyId: shell,
    ...done(-112, -82)
  })
  const walls = task('Rohbau EG bis 2. OG', 'Rohbau', [-84, -20], {
    predecessorIds: [pit],
    partyId: shell,
    ...done(-81, -9)
  })
  const truss = task('Dachstuhl und Eindeckung', 'Gebäudehülle', [-19, 9], {
    predecessorIds: [walls],
    partyId: roof,
    ...running(-8, 30)
  })
  const glazing = task('Fenster einbauen', 'Gebäudehülle', [-6, 14], {
    predecessorIds: [walls],
    partyId: windows,
    ...running(-6, 45)
  })
  task('Gebäude dicht', 'Gebäudehülle', [15, 15], { milestone: true, predecessorIds: [truss] })
  const wiring = task('Elektro Rohinstallation', 'Ausbau', [16, 44], {
    predecessorIds: [truss],
    partyId: electric
  })
  task('Heizung und Sanitär Rohinstallation', 'Ausbau', [16, 50], {
    predecessorIds: [glazing],
    partyId: plumbing
  })
  const plaster = task('Innenputz und Estrich', 'Ausbau', [51, 95], { predecessorIds: [wiring] })
  const outside = task('Außenanlagen', 'Außenanlagen', [120, 170])
  task('Abnahme und Übergabe', 'Abnahme', [205, 205], {
    milestone: true,
    predecessorIds: [plaster, outside]
  })

  const cost = (
    costGroup: CostGroup,
    name: string,
    budget: number,
    more: Partial<CostInput> = {}
  ): number =>
    saveCost({
      id: null,
      projectId,
      costGroup,
      name,
      phase: '',
      budgetCents: budget * 100,
      contractCents: null,
      changeCents: 0,
      billedCents: 0,
      settled: false,
      partyId: null,
      ...more
    })
  cost(200, 'Baufeld freimachen', 28_000, {
    contractCents: 2_640_000,
    billedCents: 2_610_000,
    settled: true
  })
  const shellCost = cost(300, 'Rohbau', 640_000, {
    contractCents: 62_800_000,
    changeCents: 4_150_000,
    billedCents: 59_400_000,
    partyId: shell
  })
  const roofCost = cost(300, 'Dach', 148_000, {
    contractCents: 15_260_000,
    partyId: roof
  })
  cost(300, 'Fenster', 126_000, {
    contractCents: 12_190_000,
    billedCents: 3_600_000,
    partyId: windows
  })
  cost(300, 'Innenausbau', 210_000, { phase: 'Ausbau' })
  cost(400, 'Elektro', 118_000, { contractCents: 11_540_000, partyId: electric })
  cost(400, 'Heizung und Sanitär', 186_000, { contractCents: 18_320_000, partyId: plumbing })
  cost(500, 'Außenanlagen', 74_000, { phase: 'Außenanlagen' })
  cost(700, 'Architekt und Fachplaner', 172_000, {
    contractCents: 17_200_000,
    billedCents: 9_800_000,
    partyId: architect
  })

  const invoice = (number: string, offset: number, netCents: number): number =>
    saveInvoice({ id: null, costId: roofCost, receiptId: null, day: day(offset), number, netCents })
  invoice('1. Abschlag', -12, 4_500_000)
  invoice('2. Abschlag', -2, 3_800_000)
  seedFinance({ today, projectId, client: 'Wohnbau Muster GmbH', roofCostId: roofCost })

  const note = (title: string, offset: number, more: Partial<NoteInput> = {}): number =>
    saveNote({
      id: null,
      projectId,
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
  note('Nachtrag Betonstahl prüfen', -4, {
    text: 'Mehrmenge laut Aufmaß, Einheitspreis stimmt mit dem Vertrag nicht überein.',
    todo: true,
    dueDate: day(-1),
    costId: shellCost,
    partyId: shell
  })
  note('Baubesprechung', -2, {
    kind: 'meeting',
    text: 'Dachdecker kommt wegen Regen erst ab Donnerstag voran. Fensterbau arbeitet im Osten weiter.',
    taskId: truss
  })
  note('Fensterbank 1. OG gerissen', -1, {
    kind: 'defect',
    todo: true,
    dueDate: day(6),
    taskId: glazing,
    partyId: windows
  })
  note('Bautagebuch', 0, {
    kind: 'diary',
    text: '4 Zimmerer, 3 Fensterbauer. 6 °C, trocken. Sparren Achse A bis D gesetzt.',
    taskId: truss
  })
  note('Leitungsführung mit Elektro abstimmen', 0, {
    todo: true,
    dueDate: day(3),
    taskId: wiring,
    partyId: electric
  })
  note('Bestandsstatik anfordern', -3, { projectId: second, todo: true, dueDate: day(10) })
  note('Angebot Baustrom vergleichen', -3, { projectId: null, todo: true })
  await seedSamples(today, projectId)
}
