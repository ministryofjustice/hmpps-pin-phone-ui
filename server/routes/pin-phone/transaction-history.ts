import { Router } from 'express'
import { LaunchpadUser } from '@ministryofjustice/hmpps-prisoner-auth'
import AuditService, { Page } from '../../services/auditService'
import paginationService from '../../services/paginationService'
import config from '../../config'
import PinPhoneService from '../../services/pinPhoneService'
import { PATHS } from '../../constants/paths'
import { TransactionHistory } from '../../pinPhone.model'
import TelemetryService from '../../services/telemetryService'

const PAGE_SIZE = 10

export default function viewTransactionsRoutes(
  router: Router,
  auditService: AuditService,
  pinPhoneService: PinPhoneService,
  telemetryService: TelemetryService,
): Router {
  router.get(PATHS.VIEW_TRANSACTION, async (req, res, _next) => {
    await auditService.logPageView(Page.VIEW_TRANSACTIONS, { who: res.locals.user.username, correlationId: req.id })
    const now = new Date()

    const month = req.query.month ? Number(req.query.month) : now.getMonth() + 1 // JavaScript months are 0-based

    const year = req.query.year ? Number(req.query.year) : now.getFullYear()
    const user = req.user as LaunchpadUser
    const allTransactions = await pinPhoneService.retrieveTransactions(user.userId, month, year)
    req.session.allTransactions = allTransactions

    if (allTransactions.length === 0) {
      return res.render('pages/pin-phone/view-transactions', {
        pinPhoneApps: config.prisonerAppsUrl,
        hasTransactions: false,
        formValues: {
        month,
        year,
      },
      months: [
        { text: 'January', value: 1 },
        { text: 'February', value: 2 },
        { text: 'March', value: 3 },
        { text: 'April', value: 4 },
        { text: 'May', value: 5 },
        { text: 'June', value: 6 },
        { text: 'July', value: 7 },
        { text: 'August', value: 8 },
        { text: 'September', value: 9 },
        { text: 'October', value: 10 },
        { text: 'November', value: 11 },
        { text: 'December', value: 12 },
      ],
      years: getLast4Years(),
      })
    }

    const currentPage = Number.parseInt(req.query.page as string, 10) || 0
    const { pageTransactions, totalElements } = getPaginatedTransactions(allTransactions, currentPage)

    const url = new URL(`${req.protocol}://${req.get('host')}${req.originalUrl}`)
    const pagination = paginationService.getPagination({ totalElements, page: currentPage, size: PAGE_SIZE }, url)
    telemetryService.trackEvent('PIN_PHONE_VIEW_TRANSACTIONS', user, {
      prisonCode: user.establishment.agency_id,
    })
    return res.render('pages/pin-phone/view-transactions', {
      tableRows: formatTransactionForTable(pageTransactions),
      pagination,
      hasTransactions: true,
      formValues: {
        month,
        year,
      },
      months: [
        { text: 'January', value: 1 },
        { text: 'February', value: 2 },
        { text: 'March', value: 3 },
        { text: 'April', value: 4 },
        { text: 'May', value: 5 },
        { text: 'June', value: 6 },
        { text: 'July', value: 7 },
        { text: 'August', value: 8 },
        { text: 'September', value: 9 },
        { text: 'October', value: 10 },
        { text: 'November', value: 11 },
        { text: 'December', value: 12 },
      ],
      years: getLast4Years(),
    })
  })

  return router
}

function getLast4Years() {
  const currentYear = new Date().getFullYear()
  const numberOfYears = 4
  return Array.from({ length: numberOfYears }, (_, i) => i + currentYear - numberOfYears + 1)
    .map(year => ({ text: year, value: year }))
    .reverse()
}
function getPaginatedTransactions(transactions: TransactionHistory[], page: number) {
  const start = page * PAGE_SIZE
  const end = Math.min(start + PAGE_SIZE, transactions.length)

  return {
    pageTransactions: transactions.slice(start, end),
    totalElements: transactions.length,
  }
}

function formatTransactionForTable(transactionHistories: TransactionHistory[]) {
  return transactionHistories.map(history => [{ text: history.date }, { text: history.time }, { text: history.amount }])
}
