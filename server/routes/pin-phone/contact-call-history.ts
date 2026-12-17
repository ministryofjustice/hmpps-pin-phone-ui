import { Router } from 'express'
import { LaunchpadUser } from '@ministryofjustice/hmpps-prisoner-auth'
import AuditService, { Page } from '../../services/auditService'
import paginationService from '../../services/paginationService'
import config from '../../config'
import PinPhoneService from '../../services/pinPhoneService'
import { PATHS } from '../../constants/paths'
import { CallHistoryRecord } from '../../pinPhone.model'
import TelemetryService from '../../services/telemetryService'

const PAGE_SIZE = 10

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export default function contactCallHistoryRoutes(
  router: Router,
  auditService: AuditService,
  pinPhoneService: PinPhoneService,
  telemetryService: TelemetryService,
): Router {
  router.get(PATHS.VIEW_CONTACT_DETAILS, async (req, res, _next) => {
    await auditService.logPageView(Page.VIEW_SPECIFIC_CALL_HISTORY, {
      who: res.locals.user.username,
      correlationId: req.id,
    })
    const selectedMonth = (req.query.month as string | undefined) || String(new Date().getMonth() + 1)
    const selectedYear = (req.query.year as string | undefined) || String(new Date().getFullYear())

    const user = req.user as LaunchpadUser

    const calls = req.session.callRecords || []

    // Store retrieved records in session
    req.session.contactName = String(req.query.name ?? req.session.contactName).trim()
    req.session.contactType = String(req.query.type ?? req.session.contactType).trim()
    req.session.contactRelation = String(req.query.desc ?? req.session.contactRelation).trim()
    req.session.phoneNumber = String(req.query.phoneNumber ?? req.session.phoneNumber).trim()

    const { contactName } = req.session
    const { contactType } = req.session
    const { contactRelation } = req.session
    const { phoneNumber } = req.session

    if (calls.length === 0) {
      return res.render('pages/pin-phone/contact-call-history', {
        pinPhoneApps: config.prisonerAppsUrl,
        hasContacts: false,
      })
    }

    const currentPage = Number.parseInt(req.query.page as string, 10) || 0
    const { pageContacts, totalElements } = getPaginatedSpecificCallHistory(calls, currentPage, contactName)

    const url = new URL(`${req.protocol}://${req.get('host')}${req.originalUrl}`)
    const pagination = paginationService.getPagination({ totalElements, page: currentPage, size: PAGE_SIZE }, url)
    telemetryService.trackEvent('PIN_PHONE_CONTACT_CALL_HISTORY', user, {
      prisonCode: user.establishment.agency_id,
    })
    return res.render('pages/pin-phone/contact-call-history', {
      pinPhoneApps: config.prisonerAppsUrl,
      tableRows: formatSpecificCallHistoryForTable(
        pageContacts,
        contactName,
        Number(selectedMonth),
        Number(selectedYear),
      ),
      pagination,
      hasContacts: true,
      monthItems: buildMonthItems(selectedMonth),
      yearItems: buildYearItems(selectedYear),
      contactName,
      contactType,
      relation: contactRelation,
      phoneNumber,
    })
  })
  return router
}

function getPaginatedSpecificCallHistory(records: CallHistoryRecord[], page: number, name: string) {
  const filteredRecords = records.filter(record => record.contactName === name)
  const start = page * PAGE_SIZE
  const end = Math.min(start + PAGE_SIZE, filteredRecords.length)

  return {
    pageContacts: filteredRecords.slice(start, end),
    totalElements: filteredRecords.length,
  }
}

/**
 * Format call records for the GOV.UK table.
 */
function formatSpecificCallHistoryForTable(
  callRecords: CallHistoryRecord[],
  contactName: string,
  selectedMonth?: number,
  selectedYear?: number,
) {
  return callRecords
    .filter(record => {
      if (record.contactName !== contactName || !record.callTime) return false

      const callDate = new Date(record.callTime)
      if (Number.isNaN(callDate.getTime())) return false

      if (selectedMonth || selectedYear) {
        const parts = new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Europe/London',
          month: 'numeric',
          year: 'numeric',
        }).formatToParts(callDate)

        const callMonth = Number(parts.find(p => p.type === 'month')?.value)
        const callYear = Number(parts.find(p => p.type === 'year')?.value)

        if (selectedMonth && callMonth !== selectedMonth) return false
        if (selectedYear && callYear !== selectedYear) return false
      }

      return true
    })
    .map(record => {
      const callDate = new Date(record.callTime!)

      const formattedDate = callDate.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Europe/London',
      })

      const formattedTime = callDate
        .toLocaleTimeString('en-GB', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
          timeZone: 'Europe/London',
        })
        .replace(/\s/g, '')
        .toLowerCase()

      return [
        { text: formattedDate },
        { text: formattedTime },
        { text: formatDuration(record.duration) },
        { text: `£${(record.costPence / 100).toFixed(2)}` },
      ]
    })
}

/**
 * Convert call duration from seconds to a readable format.
 */
function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainingSeconds = seconds % 60

  if (hours > 0) {
    return `${hours} hr ${minutes} mins ${remainingSeconds} secs`
  }

  return `${minutes} mins ${remainingSeconds} secs`
}

function buildMonthItems(selectedMonth?: string) {
  const activeMonth = selectedMonth || String(new Date().getMonth() + 1) // Defaults to current month ("12")

  return MONTHS.map((name, index) => {
    const value = String(index + 1)
    return {
      value,
      text: name,
      selected: activeMonth === value,
    }
  })
}

function buildYearItems(selectedYear?: string, startYear = new Date().getFullYear() - 5) {
  const currentYear = new Date().getFullYear()
  const activeYear = selectedYear || String(currentYear) // Defaults to current year (2026)

  const years: string[] = []
  for (let year = currentYear; year >= startYear; year -= 1) {
    years.push(String(year))
  }

  return years.map(year => ({
    value: year,
    text: year,
    selected: activeYear === year,
  }))
}
