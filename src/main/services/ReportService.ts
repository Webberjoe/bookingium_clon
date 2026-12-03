import { injectable, inject } from 'tsyringe'
import { ReportRepository } from '../repositories/ReportRepository'
import { yearReport } from '../report/yearReport'

/** The Auswertung: shows, fees and invoices of a year */
@injectable()
export class ReportService {
  constructor(@inject(ReportRepository) private reports: ReportRepository) {}

  year(year: number) {
    return yearReport(year, this.reports.showsOfYear(year), this.reports.invoicesOfYear(year))
  }

  years() {
    return this.reports.years()
  }
}
