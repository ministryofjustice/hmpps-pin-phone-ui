import type { Express } from 'express'
import request from 'supertest'

import { appWithAllRoutes, user } from '../testutils/appSetup'
import AuditService, { Page } from '../../services/auditService'
import PinPhoneService from '../../services/pinPhoneService'
import { PATHS } from '../../constants/paths'
import TelemetryService from '../../services/telemetryService'
import { CallHistoryRecord } from '../../pinPhone.model'
import createFliptClient from '../../data/fliptClient'

jest.mock('../../services/auditService')
jest.mock('../../services/pinPhoneService')
jest.mock('../../services/telemetryService')
jest.mock('../../data/fliptClient')

const auditService = new AuditService(null) as jest.Mocked<AuditService>

const pinPhoneService = new PinPhoneService(null) as jest.Mocked<PinPhoneService>

const telemetryService = {
  trackEvent: jest.fn(),
} as unknown as jest.Mocked<TelemetryService>

const mockEvaluateBoolean = jest.fn()
const mockCreateFliptClient = jest.mocked(createFliptClient)

let app: Express

const createCallRecord = (overrides: Partial<CallHistoryRecord> = {}): CallHistoryRecord => ({
  id: 2147524003,
  phoneNumber: '07700900356',
  callTime: new Date('2026-12-10T10:58:01Z'),
  duration: 23,
  costPence: 10,
  balancePence: 49990,
  type: 10,
  contactName: 'Michael Smith',
  contactTypeDescription: 'SOCIAL',
  prisonCode: 'DIHI',
  ...overrides,
})

beforeEach(() => {
  jest.clearAllMocks()

  mockEvaluateBoolean.mockReset()
  mockEvaluateBoolean.mockReturnValue({
    enabled: true,
  })

  mockCreateFliptClient.mockResolvedValue({
    evaluateBoolean: mockEvaluateBoolean,
  } as unknown as Awaited<ReturnType<typeof createFliptClient>>)

  app = appWithAllRoutes({
    services: {
      auditService,
      pinPhoneService,
      telemetryService,
    },
    userSupplier: () => user,
  })
})

afterEach(() => {
  jest.resetAllMocks()
})

describe('GET /pin-phone/view-call-history', () => {
  it('should render the call history page with call records', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue([
      createCallRecord({
        duration: 735,
        costPence: 67,
        balancePence: 1000,
      }),
    ])

    const response = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({ page: 0 })

    expect(response.status).toBe(200)

    expect(response.text).toContain('View Call History')
    expect(response.text).toContain('Michael Smith')
    expect(response.text).toContain('10 December 2026')
    expect(response.text).toContain('10:58am')
    expect(response.text).toContain('£0.67')
    expect(response.text).toContain('12 mins 15 secs')
    expect(response.text).toContain('1 total results')

    expect(pinPhoneService.retrieveCallHistory).toHaveBeenCalledTimes(1)

    expect(pinPhoneService.retrieveCallHistory).toHaveBeenCalledWith(
      expect.objectContaining({
        prisonerId: user.userId,
        pageSize: 10,
        pageNumber: 1,
        startDate: expect.any(Date),
        endDate: expect.any(Date),
        reference: expect.any(String),
      }),
    )
  })

  it('should render call records with empty contact details', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue([
      createCallRecord({
        contactName: '',
        contactTypeDescription: '',
      }),
    ])

    const response = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({ page: 0 })

    expect(response.status).toBe(200)

    expect(response.text).toContain('View Call History')
    expect(response.text).toContain('10:58am')
    expect(response.text).toContain('£0.10')
    expect(response.text).toContain('0 mins 23 secs')
    expect(response.text).toContain('Unknown')
    expect(response.text).toContain('1 total results')

    expect(pinPhoneService.retrieveCallHistory).toHaveBeenCalledTimes(1)
  })

  it('should render no call history message when no records exist', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue([])

    const response = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({ page: 0 })

    expect(response.status).toBe(200)

    expect(response.text).toContain('View Call History')
    expect(response.text).toContain('You have no call history')
    expect(response.text).not.toContain('Michael Smith')

    expect(pinPhoneService.retrieveCallHistory).toHaveBeenCalledTimes(1)
  })

  it('should handle pagination correctly', async () => {
    const calls: CallHistoryRecord[] = Array.from({ length: 15 }, (_, i) =>
      createCallRecord({
        id: 2147524003 + i,
        phoneNumber: `070000000${i.toString().padStart(2, '0')}`,
        contactName: `Contact ${i.toString().padStart(2, '0')}`,
        duration: 60,
        costPence: 10,
        balancePence: 1000,
      }),
    )

    pinPhoneService.retrieveCallHistory.mockResolvedValue(calls)

    // First page: records 0 to 9
    const responsePage0 = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({ page: 0 })

    expect(responsePage0.status).toBe(200)

    expect(responsePage0.text).toContain('Contact 00')
    expect(responsePage0.text).toContain('Contact 09')

    expect(responsePage0.text).not.toContain('Contact 10')
    expect(responsePage0.text).not.toContain('Contact 14')

    expect(responsePage0.text).toContain('Showing 1 to 10 of 15 total results')

    // Second page: records 10 to 14
    const responsePage1 = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({ page: 1 })

    expect(responsePage1.status).toBe(200)

    expect(responsePage1.text).not.toContain('Contact 00')
    expect(responsePage1.text).not.toContain('Contact 09')

    expect(responsePage1.text).toContain('Contact 10')
    expect(responsePage1.text).toContain('Contact 14')

    expect(responsePage1.text).toContain('Showing 11 to 15 of 15 total results')

    expect(pinPhoneService.retrieveCallHistory).toHaveBeenCalledTimes(2)

    // UI pagination should not change the API page number
    expect(pinPhoneService.retrieveCallHistory).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        prisonerId: user.userId,
        pageSize: 10,
        pageNumber: 1,
      }),
    )
  })

  it('should render a single call record correctly', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue([createCallRecord()])

    const response = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({ page: 0 })

    expect(response.status).toBe(200)

    expect(response.text).toContain('Michael Smith')
    expect(response.text).toContain('10:58am')
    expect(response.text).toContain('£0.10')
    expect(response.text).toContain('0 mins 23 secs')
    expect(response.text).toContain('1 total results')
  })

  it('should default to the first page when no page parameter is provided', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue([createCallRecord()])

    const response = await request(app).get(PATHS.VIEW_CALL_HISTORY)

    expect(response.status).toBe(200)

    expect(response.text).toContain('Michael Smith')
    expect(response.text).toContain('£0.10')
    expect(response.text).toContain('1 total results')

    expect(pinPhoneService.retrieveCallHistory).toHaveBeenCalledWith(
      expect.objectContaining({
        pageNumber: 1,
        pageSize: 10,
      }),
    )
  })

  it('should default to the first page when an invalid page is provided', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue([createCallRecord()])

    const response = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({ page: 'invalid' })

    expect(response.status).toBe(200)

    expect(response.text).toContain('Michael Smith')
    expect(response.text).toContain('1 total results')
  })

  it('should default to the first page when a negative page is provided', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue([createCallRecord()])

    const response = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({ page: -1 })

    expect(response.status).toBe(200)

    expect(response.text).toContain('Michael Smith')
    expect(response.text).toContain('1 total results')
  })

  it('should handle a page number greater than the available pages', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue([createCallRecord()])

    const response = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({ page: 100 })

    expect(response.status).toBe(200)

    expect(response.text).toContain('Michael Smith')
    expect(response.text).toContain('1 total results')
  })

  it('should handle a null call time', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue([
      createCallRecord({
        callTime: null,
      }),
    ])

    const response = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({ page: 0 })

    expect(response.status).toBe(200)

    expect(response.text).toContain('Michael Smith')
    expect(response.text).toContain('£0.10')
    expect(response.text).toContain('0 mins 23 secs')
    expect(response.text).not.toContain('Invalid Date')
  })

  it('should format call duration greater than one hour', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue([
      createCallRecord({
        duration: 3675,
      }),
    ])

    const response = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({ page: 0 })

    expect(response.status).toBe(200)

    expect(response.text).toContain('1 hr 1 mins 15 secs')
  })

  it('should render contact name as a clickable link', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue([
      createCallRecord({
        id: 2147524003,
        contactName: 'Michael Smith',
      }),
    ])

    const response = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({ page: 0 })

    expect(response.status).toBe(200)

    expect(response.text).toContain('Michael Smith')
    expect(response.text).toContain('govuk-link')
    expect(response.text).toContain('callId=2147524003')
  })

  it('should log the call history page view', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue([createCallRecord()])

    await request(app).get(PATHS.VIEW_CALL_HISTORY)

    expect(auditService.logPageView).toHaveBeenCalledWith(
      Page.VIEW_CALL_HISTORY,
      expect.objectContaining({
        who: expect.any(String),
        correlationId: expect.any(String),
      }),
    )
  })

  describe('Feature flag', () => {
    it('should allow access when feature flag is enabled', async () => {
      pinPhoneService.retrieveCallHistory.mockResolvedValue([createCallRecord()])

      const response = await request(app).get(PATHS.VIEW_CALL_HISTORY)

      expect(response.status).toBe(200)

      expect(mockCreateFliptClient).toHaveBeenCalledTimes(1)

      expect(mockEvaluateBoolean).toHaveBeenCalledWith({
        flagKey: 'view-call-history',
        entityId: expect.any(String),
        context: {},
      })

      expect(pinPhoneService.retrieveCallHistory).toHaveBeenCalledTimes(1)
    })

    it('should redirect when feature flag is disabled', async () => {
      mockEvaluateBoolean.mockReturnValue({
        enabled: false,
      })

      const response = await request(app).get(PATHS.VIEW_CALL_HISTORY)

      expect(response.status).toBe(302)
      expect(response.headers.location).toBe('/pin-phone')

      expect(mockEvaluateBoolean).toHaveBeenCalledWith({
        flagKey: 'view-call-history',
        entityId: expect.any(String),
        context: {},
      })

      expect(pinPhoneService.retrieveCallHistory).not.toHaveBeenCalled()
      expect(auditService.logPageView).not.toHaveBeenCalled()
    })

    it('should not retrieve call history when feature flag is disabled', async () => {
      mockEvaluateBoolean.mockReturnValue({
        enabled: false,
      })

      const response = await request(app).get(PATHS.VIEW_CALL_HISTORY)

      expect(response.status).toBe(302)

      expect(pinPhoneService.retrieveCallHistory).not.toHaveBeenCalled()
    })

    it('should return 500 when Flipt evaluation fails', async () => {
      const error = new Error('Flipt evaluation failed')

      mockEvaluateBoolean.mockImplementation(() => {
        throw error
      })

      const response = await request(app).get(PATHS.VIEW_CALL_HISTORY)

      expect(response.status).toBe(500)

      expect(pinPhoneService.retrieveCallHistory).not.toHaveBeenCalled()
      expect(auditService.logPageView).not.toHaveBeenCalled()
    })

    it('should return 500 when Flipt client initialization fails', async () => {
      mockCreateFliptClient.mockRejectedValue(new Error('Failed to initialize Flipt'))

      const response = await request(app).get(PATHS.VIEW_CALL_HISTORY)

      expect(response.status).toBe(500)

      expect(mockEvaluateBoolean).not.toHaveBeenCalled()
      expect(pinPhoneService.retrieveCallHistory).not.toHaveBeenCalled()
      expect(auditService.logPageView).not.toHaveBeenCalled()
    })
  })
})
