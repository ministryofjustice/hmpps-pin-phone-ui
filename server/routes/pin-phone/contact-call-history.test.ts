import express, { Express } from 'express'
import request from 'supertest'
import { LaunchpadUser } from '@ministryofjustice/hmpps-prisoner-auth'
import contactCallHistoryRoutes from './contact-call-history'
import AuditService, { Page } from '../../services/auditService'
import PinPhoneService from '../../services/pinPhoneService'
import TelemetryService from '../../services/telemetryService'
import paginationService from '../../services/paginationService'
import { PATHS } from '../../constants/paths'
import { CallHistoryRecord } from '../../pinPhone.model'

jest.mock('../../services/auditService')
jest.mock('../../services/pinPhoneService')
jest.mock('../../services/telemetryService')
jest.mock('../../services/paginationService')
jest.mock('../../config', () => ({
  prisonerAppsUrl: 'https://test.gov.uk',
}))

describe('contactCallHistoryRoutes', () => {
  let app: Express
  let auditService: jest.Mocked<AuditService>
  let pinPhoneService: jest.Mocked<PinPhoneService>
  let telemetryService: jest.Mocked<TelemetryService>
  let mockSession: Record<string, unknown>

  const mockUser: LaunchpadUser = {
    authSource: 'prisoner-auth',
    username: 'PRISONER_1',
    userId: '12345',
    userUuid: '00000000-0000-0000-0000-000000000000',
    name: 'Prisoner One',
    displayName: 'Prisoner One',
    userRoles: [],
    token: 'mock-token',
    accessToken: 'mock-access-token',
    refreshToken: 'mock-refresh-token',
    idToken: {} as LaunchpadUser['idToken'],
    establishment: {
      agency_id: 'MDI',
      name: 'Moorland (HMP)',
      display_name: 'Moorland',
      youth: false,
    },
  }

  beforeEach(() => {
    jest.clearAllMocks()
    jest.useFakeTimers().setSystemTime(new Date('2026-12-21T10:00:00Z'))

    auditService = new AuditService(null as never) as jest.Mocked<AuditService>
    pinPhoneService = new PinPhoneService(null as never) as jest.Mocked<PinPhoneService>
    telemetryService = new TelemetryService() as jest.Mocked<TelemetryService>

    ;(paginationService.getPagination as jest.Mock).mockReturnValue({
      items: [],
      results: { count: 0, from: 0, to: 0 },
    })

    mockSession = {}

    app = express()
    app.use((req, res, next) => {
      req.id = 'test-correlation-id'
      req.user = mockUser
      req.session = mockSession as never
      res.locals.user = mockUser
      res.render = jest.fn((view: string, options?: object) => {
        res.status(200).json({ view, options })
      }) as never
      next()
    })

    const router = express.Router()
    app.use(contactCallHistoryRoutes(router, auditService, pinPhoneService, telemetryService))
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe(`GET ${PATHS.VIEW_CONTACT_DETAILS}`, () => {
    it('logs audit page view and tracks telemetry event', async () => {
      mockSession.callRecords = [
        {
          contactName: 'John Doe',
          callTime: new Date('2026-12-15T10:00:00Z'),
          duration: 60,
          costPence: 10,
        },
      ]

      await request(app).get(PATHS.VIEW_CONTACT_DETAILS).query({ name: 'John Doe' }).expect(200)

      expect(auditService.logPageView).toHaveBeenCalledWith(Page.VIEW_SPECIFIC_CALL_HISTORY, {
        who: 'PRISONER_1',
        correlationId: 'test-correlation-id',
      })
      expect(telemetryService.trackEvent).toHaveBeenCalledWith('PIN_PHONE_CONTACT_CALL_HISTORY', mockUser, {
        prisonCode: 'MDI',
      })
    })

    it('renders empty state when session has no callRecords', async () => {
      mockSession.callRecords = []

      const res = await request(app).get(PATHS.VIEW_CONTACT_DETAILS).query({ name: 'John Doe' }).expect(200)

      expect(res.body).toEqual({
        view: 'pages/pin-phone/contact-call-history',
        options: {
          pinPhoneApps: 'https://test.gov.uk',
          hasContacts: false,
        },
      })
      expect(telemetryService.trackEvent).not.toHaveBeenCalled()
    })

    it('renders formatted call history table for matching contact, month, and year', async () => {
      const records: Partial<CallHistoryRecord>[] = [
        {
          contactName: 'John Doe',
          callTime: new Date('2026-12-15T14:05:00Z'),
          duration: 125, // 2 mins 5 secs
          costPence: 155, // £1.55
        },
        {
          contactName: 'John Doe',
          callTime: new Date('2026-12-10T09:30:00Z'),
          duration: 3665, // 1 hr 1 mins 5 secs
          costPence: 0, // £0.00
        },
        {
          contactName: 'John Doe',
          callTime: new Date('2026-11-10T09:30:00Z'), // Different month -> excluded
          duration: 60,
          costPence: 50,
        },
        {
          contactName: 'Other Contact', // Different contact -> excluded
          callTime: new Date('2026-12-15T14:05:00Z'),
          duration: 60,
          costPence: 50,
        },
      ]
      mockSession.callRecords = records

      const res = await request(app)
        .get(PATHS.VIEW_CONTACT_DETAILS)
        .query({
          name: '  John Doe  ',
          type: 'Social',
          desc: 'Brother',
          phoneNumber: '07700900000',
          month: '12',
          year: '2026',
        })
        .expect(200)

      expect(res.body.view).toBe('pages/pin-phone/contact-call-history')
      expect(res.body.options).toMatchObject({
        pinPhoneApps: 'https://test.gov.uk',
        hasContacts: true,
        contactName: 'John Doe',
        contactType: 'Social',
        relation: 'Brother',
        phoneNumber: '07700900000',
        tableRows: [
          [{ text: '15 December 2026' }, { text: '2:05pm' }, { text: '2 mins 5 secs' }, { text: '£1.55' }],
          [{ text: '10 December 2026' }, { text: '9:30am' }, { text: '1 hr 1 mins 5 secs' }, { text: '£0.00' }],
        ],
      })
    })

    it('preserves contact metadata from session when query parameters are omitted', async () => {
      mockSession = {
        callRecords: [{ contactName: 'Jane Smith', callTime: '2026-12-01T10:00:00Z', duration: 30, costPence: 10 }],
        contactName: 'Jane Smith',
        contactType: 'Legal',
        contactRelation: 'Solicitor',
        phoneNumber: '02079460000',
      }

      const res = await request(app).get(PATHS.VIEW_CONTACT_DETAILS).query({ month: '12', year: '2026' }).expect(200)

      expect(res.body.options).toMatchObject({
        contactName: 'Jane Smith',
        contactType: 'Legal',
        relation: 'Solicitor',
        phoneNumber: '02079460000',
      })
      expect(res.body.options.tableRows).toHaveLength(1)
    })

    it('handles BST (Europe/London) timezone boundaries accurately', async () => {
      // 2026-05-31T23:30:00Z is 2026-06-01 00:30am in BST (Europe/London)
      mockSession.callRecords = [
        {
          contactName: 'John Doe',
          callTime: '2026-05-31T23:30:00Z',
          duration: 60,
          costPence: 25,
        },
      ]

      const res = await request(app)
        .get(PATHS.VIEW_CONTACT_DETAILS)
        .query({ name: 'John Doe', month: '6', year: '2026' })
        .expect(200)

      expect(res.body.options.tableRows).toEqual([
        [{ text: '1 June 2026' }, { text: '12:30am' }, { text: '1 mins 0 secs' }, { text: '£0.25' }],
      ])
    })

    it('safely ignores records with missing or invalid callTime values', async () => {
      mockSession.callRecords = [
        { contactName: 'John Doe', callTime: undefined, duration: 60, costPence: 10 },
        { contactName: 'John Doe', callTime: 'invalid-date-string', duration: 60, costPence: 10 },
      ]

      const res = await request(app)
        .get(PATHS.VIEW_CONTACT_DETAILS)
        .query({ name: 'John Doe', month: '12', year: '2026' })
        .expect(200)

      expect(res.body.options.tableRows).toEqual([])
    })

    it('paginates records in batches of 10 and passes pagination metadata to paginationService', async () => {
      const records = Array.from({ length: 15 }, (_, idx) => ({
        contactName: 'John Doe',
        callTime: `2026-12-${String(idx + 1).padStart(2, '0')}T12:00:00Z`,
        duration: 60,
        costPence: 10,
      }))
      mockSession.callRecords = records

      const res = await request(app)
        .get(PATHS.VIEW_CONTACT_DETAILS)
        .query({ name: 'John Doe', month: '12', year: '2026', page: '1' })
        .expect(200)

      expect(paginationService.getPagination).toHaveBeenCalledWith(
        { totalElements: 15, page: 1, size: 10 },
        expect.any(URL),
      )
      expect(res.body.options.tableRows).toHaveLength(5)
    })

    it('defaults monthItems and yearItems to current date (December 2026) when query params are absent', async () => {
      mockSession.callRecords = [
        { contactName: 'John Doe', callTime: '2026-12-01T10:00:00Z', duration: 10, costPence: 5 },
      ]

      const res = await request(app).get(PATHS.VIEW_CONTACT_DETAILS).query({ name: 'John Doe' }).expect(200)

      const { monthItems, yearItems } = res.body.options
      expect(monthItems).toHaveLength(12)
      expect(monthItems.find((m: { value: string }) => m.value === '12')).toEqual({
        value: '12',
        text: 'December',
        selected: true,
      })

      expect(yearItems).toEqual([
        { value: '2026', text: '2026', selected: true },
        { value: '2025', text: '2025', selected: false },
        { value: '2024', text: '2024', selected: false },
        { value: '2023', text: '2023', selected: false },
        { value: '2022', text: '2022', selected: false },
        { value: '2021', text: '2021', selected: false },
      ])
    })
  })
})
