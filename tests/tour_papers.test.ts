// Papers for shows abroad: an open point per show, covered once by the tour's paper list.
import 'reflect-metadata'
import { describe, expect, it } from 'vitest'
import { container } from 'tsyringe'
import { db } from '../src/main/db/index'
import { schema } from '../src/main/db/schema'
import { OpenItemsService } from '../src/main/services/OpenItemsService'
import { EventStepService } from '../src/main/services/EventStepService'
import { TourImportService } from '../src/main/services/TourImportService'
import { openItemTab, openItemText } from '../src/renderer/src/components/open-items/openItemText'
import { setupTestDb } from './helpers/setup'

setupTestDb()

const TODAY = '2027-03-01'
let counter = 0

/** A confirmed show in a club in `countryCode` */
function show(countryCode: string, values: Partial<typeof schema.deal_memo.$inferInsert> = {}) {
  counter += 1
  const company = db
    .insert(schema.company)
    .values({ name: `Papier Firma ${counter}` })
    .returning()
    .get()
  const band = db
    .insert(schema.band)
    .values({ name: `Papier Band ${counter}`, company_id: company.id })
    .returning()
    .get()
  const address = db
    .insert(schema.address)
    .values({ city: 'Musterstadt', country_code: countryCode })
    .returning()
    .get()
  const venue = db
    .insert(schema.venue)
    .values({ name: `Club ${counter}`, address_id: address.id })
    .returning()
    .get()
  return db
    .insert(schema.deal_memo)
    .values({
      name: `Papier ${counter}`,
      band_id: band.id,
      venue_id: venue.id,
      status: 'confirmed',
      date: '2027-03-20',
      ...values
    })
    .returning()
    .get().id
}

const papersOf = async (eventId: number) =>
  (await container.resolve(OpenItemsService).list(eventId, TODAY)).filter(
    (item) => item.kind === 'papers'
  )
const steps = () => container.resolve(EventStepService)

describe('papers for shows abroad', () => {
  it('is open for a confirmed show abroad within six weeks, not at home or later', async () => {
    const abroad = show('CH')
    const [item] = await papersOf(abroad)
    expect(item).toMatchObject({ kind: 'papers', date: '2027-03-20' })
    expect(openItemTab(item)).toBe('advancing')
    expect(openItemText(item, TODAY)).toContain('Show im Ausland am 20.03.2027')

    expect(await papersOf(show('DE'))).toEqual([])
    expect(await papersOf(show(''))).toEqual([])
    expect(await papersOf(show('AT', { date: '2027-06-01' }))).toEqual([])
    expect(await papersOf(show('AT', { status: 'pending' }))).toEqual([])
  })

  it('goes when the step is ticked on the show', async () => {
    const id = show('NO')
    steps().set({ eventId: id, step: 'papers', done: true })
    expect(await papersOf(id)).toEqual([])
  })

  it('goes for every show of a tour once all of its papers are done', async () => {
    const first = show('CH', { tour: 'Alpen 2027' })
    const second = show('AT', { tour: 'Alpen 2027' })
    let papers = steps().addTourPaper({
      tour: 'Alpen 2027',
      kind: 'a1',
      note: 'alle',
      dueDate: '2027-03-10'
    })
    papers = steps().addTourPaper({ tour: 'Alpen 2027', kind: 'carnet', note: '', dueDate: null })
    expect(papers.map((paper) => paper.kind)).toEqual(['a1', 'carnet'])

    steps().setTourPaperDone({ id: papers[0].id, done: true })
    expect(await papersOf(first)).toHaveLength(1)

    papers = steps().setTourPaperDone({ id: papers[1].id, done: true })
    expect(papers.every((paper) => paper.doneAt !== null)).toBe(true)
    expect(await papersOf(first)).toEqual([])
    expect(await papersOf(second)).toEqual([])

    // a new open paper brings the point back
    const added = steps().addTourPaper({
      tour: 'Alpen 2027',
      kind: 'visa',
      note: '',
      dueDate: null
    })
    expect(await papersOf(first)).toHaveLength(1)
    expect(steps().deleteTourPaper(added.at(-1)!.id)).toHaveLength(2)
    expect(await papersOf(first)).toEqual([])
  })

  it('keeps the papers with the tour when it is renamed', async () => {
    const id = show('CH', { tour: 'Alt' })
    steps().addTourPaper({ tour: 'Alt', kind: 'work_permit', note: '', dueDate: null })
    container.resolve(TourImportService).saveTour({ name: 'Neu', previous: 'Alt', eventIds: [id] })
    expect(steps().tourPapers('Alt')).toEqual([])
    expect(
      steps()
        .tourPapers('Neu')
        .map((paper) => paper.kind)
    ).toEqual(['work_permit'])
  })
})
