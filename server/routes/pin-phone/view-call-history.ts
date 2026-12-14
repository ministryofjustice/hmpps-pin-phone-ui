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

      const user = req.user as LaunchpadUser

      const currentPage = Number.parseInt(req.query.page as string, 10) || 0

      const endDate = new Date()

      const startDate = new Date()
      startDate.setMonth(startDate.getMonth() - 1)

      const request: CallHistoryRequest = {
        reference: crypto.randomUUID().replace(/-/g, '').substring(0, 20),
        prisonerId: user.userId,
        startDate,
        endDate,
        pageSize: PAGE_SIZE,
        pageNumber: currentPage + 1,
      }

      logger.info(`Call history request: ${JSON.stringify(request)}`)

      const callHistory = await pinPhoneService.retrieveCallHistory(request)
      // const callRecords = (await pinPhoneService.retrieveCallHistory(request))

      const calls = callHistory?.calls ?? []

      if (calls.length === 0) {
        return res.render('pages/pin-phone/view-call-history', {
          pinPhoneApps: config.prisonerAppsUrl,
          hasCallHistory: false,
        })
      }
      telemetryService.trackEvent('PIN_PHONE_VIEW_CALL_HISTORY', user, {
        prisonCode: user.establishment.agency_id,
      })

      logger.info(`Retrieved ${calls.length} call records for prisoner ${user.userId}`)

      req.session.callRecords = calls

      if (calls.length === 0) {
        return res.render('pages/pin-phone/view-call-history', {
          pinPhoneApps: config.prisonerAppsUrl,
          hasCallHistory: false,
        })
      }

      const { pageCallHistory, totalElements } = getPaginatedCallHistory(callHistory.calls, currentPage)

      const url = new URL(`${req.protocol}://${req.get('host')}${req.originalUrl}`)

      const pagination = paginationService.getPagination(
        {
          totalElements,
          page: currentPage,
          size: PAGE_SIZE,
        },
        url,
      )

      return res.render('pages/pin-phone/view-call-history', {
        pinPhoneApps: config.prisonerAppsUrl,
        tableRows: formatCallHistoryForTable(pageCallHistory),
        pagination,
        hasCallHistory: true,
      })
    } catch (error) {
      return next(error)
    }
  })

  return router
}

function getPaginatedCallHistory(calls: CallHistoryRecord[], page: number) {
  const start = page * PAGE_SIZE
  const end = Math.min(start + PAGE_SIZE, calls.length)

  return {
    pageCallHistory: calls.slice(start, end),
    totalElements: calls.length,
  }
}

function formatCallHistoryForTable(callRecords: CallHistoryRecord[]) {
  return callRecords.map(record => {
    const callDate = record.callTime ? new Date(record.callTime) : null

    return [
      {
        text: callDate?.toLocaleDateString('en-GB') ?? '',
      },
      {
        text:
          callDate?.toLocaleTimeString('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
          }) ?? '',
      },
      {
        text: formatDuration(record.duration),
      },
      {
        text: `£${(record.costPence / 100).toFixed(2)}`,
      },
      {
        text: record.contactName || 'Unknown',
      },
    ]
  })
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainingSeconds = seconds % 60

  if (hours > 0) {
    return `${hours} hr ${minutes} mins ${remainingSeconds} secs`
  }

  return `${minutes} mins ${remainingSeconds} secs`
}
