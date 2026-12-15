import { injectable } from 'tsyringe'
import { and, asc, eq, sql } from 'drizzle-orm'
import { db } from '../db'
import { schema } from '../db/schema'
import type { AddTourPaperInput, EventStep, EventStepRef } from '../api/schemas/event_step.schema'

// Steps of a show done outside the program ("extern erledigt"); a row = ticked

@injectable()
export class EventStepRepository {
  eventExists(eventId: number): boolean {
    return Boolean(
      db
        .select({ id: schema.deal_memo.id })
        .from(schema.deal_memo)
        .where(eq(schema.deal_memo.id, eventId))
        .get()
    )
  }

  listByEvent(eventId: number) {
    return db
      .select()
      .from(schema.event_step_done)
      .where(eq(schema.event_step_done.deal_memo_id, eventId))
      .orderBy(asc(schema.event_step_done.id))
      .all()
  }

  /** Ticks a step; ticking it again keeps the first tick */
  tick(eventId: number, step: EventStep): void {
    db.insert(schema.event_step_done)
      .values({ deal_memo_id: eventId, step })
      .onConflictDoNothing({
        target: [schema.event_step_done.deal_memo_id, schema.event_step_done.step]
      })
      .run()
  }

  untick(eventId: number, step: EventStep): void {
    db.delete(schema.event_step_done)
      .where(
        and(eq(schema.event_step_done.deal_memo_id, eventId), eq(schema.event_step_done.step, step))
      )
      .run()
  }

  /**
   * Ticks (done) or unticks several steps in one transaction and returns those that changed:
   * a step already ticked is not ticked again, one not ticked is not unticked. An unknown event
   * rolls everything back.
   */
  setMany(steps: EventStepRef[], done: boolean): EventStepRef[] {
    return db.transaction((tx) => {
      const changed: EventStepRef[] = []
      for (const { eventId, step } of steps) {
        const exists = tx
          .select({ id: schema.deal_memo.id })
          .from(schema.deal_memo)
          .where(eq(schema.deal_memo.id, eventId))
          .get()
        if (!exists) throw new Error('Event nicht gefunden')
        const result = done
          ? tx
              .insert(schema.event_step_done)
              .values({ deal_memo_id: eventId, step })
              .onConflictDoNothing({
                target: [schema.event_step_done.deal_memo_id, schema.event_step_done.step]
              })
              .run()
          : tx
              .delete(schema.event_step_done)
              .where(
                and(
                  eq(schema.event_step_done.deal_memo_id, eventId),
                  eq(schema.event_step_done.step, step)
                )
              )
              .run()
        if (result.changes > 0) changed.push({ eventId, step })
      }
      return changed
    })
  }

  /** The papers of a tour, by due date (none last), then as added */
  listTourPapers(tour: string) {
    return db
      .select()
      .from(schema.tour_paper)
      .where(eq(schema.tour_paper.tour, tour))
      .orderBy(
        sql`${schema.tour_paper.due_date} is null`,
        asc(schema.tour_paper.due_date),
        asc(schema.tour_paper.id)
      )
      .all()
  }

  addTourPaper(input: AddTourPaperInput): void {
    db.insert(schema.tour_paper)
      .values({ tour: input.tour, kind: input.kind, note: input.note, due_date: input.dueDate })
      .run()
  }

  /** The tour of the paper, null when it is gone */
  setTourPaperDone(id: number, done: boolean): string | null {
    const row = db
      .update(schema.tour_paper)
      .set({ done_at: done ? sql`(datetime('now'))` : null, updated_at: sql`(datetime('now'))` })
      .where(eq(schema.tour_paper.id, id))
      .returning({ tour: schema.tour_paper.tour })
      .get()
    return row?.tour ?? null
  }

  /** The tour of the deleted paper, null when it was gone */
  deleteTourPaper(id: number): string | null {
    const row = db
      .delete(schema.tour_paper)
      .where(eq(schema.tour_paper.id, id))
      .returning({ tour: schema.tour_paper.tour })
      .get()
    return row?.tour ?? null
  }
}
