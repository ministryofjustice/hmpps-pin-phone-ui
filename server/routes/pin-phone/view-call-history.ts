import { randomUUID } from 'crypto'
import { Router } from 'express'
import { LaunchpadUser } from '@ministryofjustice/hmpps-prisoner-auth'

import AuditService, { Page } from '../../services/auditService'
import paginationService from '../../services/paginationService'
import PinPhoneService from '../../services/pinPhoneService'
import { PATHS } from '../../constants/paths'
import { CallHistoryRecord, CallHistoryRequest } from '../../pinPhone.model'
import config from '../../config'
import logger from '../../../logger'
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

export default function viewCallHistoryRoutes(
  router: Router,
  auditService: AuditService,
  pinPhoneService: PinPhoneService,
  telemetryService: TelemetryService,
): Router {
  router.get(PATHS.VIEW_CALL_HISTORY, async (req, res, next) => {
    try {
      await auditService.logPageView(Page.VIEW_CALL_HISTORY, {
        who: res.locals.user.username,
        correlationId: req.id,
      })
      const selectedMonth = (req.query.month as string | undefined) || String(new Date().getMonth() + 1)
      const selectedYear = (req.query.year as string | undefined) || String(new Date().getFullYear())

      const user = req.user as LaunchpadUser

      // UI pagination is zero-based
      const requestedPage = Number(req.query.page)
      const currentPage = Number.isSafeInteger(requestedPage) && requestedPage >= 0 ? requestedPage : 0

      // Get call history for the previous month
      const endDate = new Date()

      const startDate = new Date(endDate)
      startDate.setMonth(startDate.getMonth() - 1)

      const request: CallHistoryRequest = {
        reference: randomUUID().replace(/-/g, '').substring(0, 20),
        prisonerId: user.userId,
        startDate,
        endDate,
        pageSize: PAGE_SIZE,
        pageNumber: 1,
      }

      logger.info(`Call history request: ${JSON.stringify(request)}`)

      // API returns CallHistoryRecord[] directly
      const response = await pinPhoneService.retrieveCallHistory(request)

      const calls: CallHistoryRecord[] = Array.isArray(response) ? response : []

      logger.info(`Retrieved ${calls.length} call records for prisoner ${user.userId}`)

      // Store retrieved records in session
      req.session.callRecords = calls

      // Track call history page view
      telemetryService.trackEvent('PIN_PHONE_VIEW_CALL_HISTORY', user, {
        prisonCode: user.establishment.agency_id,
      })

      // Handle empty call history
      if (calls.length === 0) {
        return res.render('pages/pin-phone/view-call-history', {
          pinPhoneApps: config.prisonerAppsUrl,
          hasCallHistory: false,
          tableRows: [],
        })
      }

      // Ensure requested page is within the available range
      const totalPages = Math.ceil(calls.length / PAGE_SIZE)

      const page = Math.min(currentPage, totalPages - 1)

      // Paginate call history
      const { pageCallHistory, totalElements } = getPaginatedCallHistory(calls, page, selectedMonth, selectedYear)

      // Generate pagination URL
      const url = new URL(`${req.protocol}://${req.get('host')}${req.originalUrl}`)

      const pagination = paginationService.getPagination(
        {
          totalElements,
          page,
          size: PAGE_SIZE,
        },
        url,
      )

      return res.render('pages/pin-phone/view-call-history', {
        pinPhoneApps: config.prisonerAppsUrl,
        tableRows: formatCallHistoryForTable(pageCallHistory, Number(selectedMonth), Number(selectedYear)),
        pagination,
        hasCallHistory: true,
        monthItems: buildMonthItems(selectedMonth),
        yearItems: buildYearItems(selectedYear),
      })
    } catch (error) {
      return next(error)
    }
  })

  return router
}

/**
 * Paginate call history records.
 */
function getPaginatedCallHistory(
  calls: CallHistoryRecord[],
  page: number,
  selectedMonth: string,
  selectedYear: string,
) {
  const filteredCalls = calls.filter(call => {
    if (selectedMonth || selectedYear) {
      if (!call.callTime) {
        const callDate = new Date(call.callTime)
        if (!Number.isNaN(callDate.getTime())) {
          const parts = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Europe/London',
            month: 'numeric',
            year: 'numeric',
          }).formatToParts(callDate)

          return (
            Number(parts.find(p => p.type === 'month')?.value) === Number(selectedMonth) &&
            Number(parts.find(p => p.type === 'year')?.value) === Number(selectedYear)
          )
        }
      }
    }
    return true
  })
  const start = page * PAGE_SIZE
  const end = Math.min(start + PAGE_SIZE, filteredCalls.length)

  return {
    pageCallHistory: filteredCalls.slice(start, end),
    totalElements: filteredCalls.length,
  }
}

/**
 * Format call records for the GOV.UK table.
 */
function formatCallHistoryForTable(callRecords: CallHistoryRecord[], selectedMonth?: number, selectedYear?: number) {
  return callRecords
    .filter(record => {
      if (selectedMonth || selectedYear) {
        if (!record.callTime) return false

        const callDate = new Date(record.callTime)
        if (Number.isNaN(callDate.getTime())) return false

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
      const callDate = record.callTime ? new Date(record.callTime) : null

      const validCallDate = callDate && !Number.isNaN(callDate.getTime()) ? callDate : null

      const formattedDate = validCallDate
        ? validCallDate.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            timeZone: 'Europe/London',
          })
        : ''

      const formattedTime = validCallDate
        ? validCallDate
            .toLocaleTimeString('en-GB', {
              hour: 'numeric',
              minute: '2-digit',
              hour12: true,
              timeZone: 'Europe/London',
            })
            .replace(/\s/g, '')
            .toLowerCase()
        : ''

      return [
        {
          text: formattedDate,
        },
        {
          text: formattedTime,
        },
        {
          text: formatDuration(record.duration),
        },
        {
          text: `£${(record.costPence / 100).toFixed(2)}`,
        },
        {
          html: `
          <a class="govuk-link"
             href="${PATHS.VIEW_CONTACT_DETAILS}?callId=${record.id}
             &type=${record.type}&name=${encodeURIComponent(record.contactName)}
             &desc=${record.contactTypeDescription}
             &phoneNumber=${record.phoneNumber}"'>
            ${escapeHtml(record.contactName || 'Unknown')}
          </a>
        `,
        },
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

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }

    return entities[character]
  })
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
