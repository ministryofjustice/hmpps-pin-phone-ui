import type { Express } from 'express'
import request from 'supertest'

import { appWithAllRoutes, user } from '../testutils/appSetup'
import AuditService from '../../services/auditService'
import PinPhoneService from '../../services/pinPhoneService'
import { PATHS } from '../../constants/paths'
import TelemetryService from '../../services/telemetryService'

jest.mock('../../services/auditService')
jest.mock('../../services/pinPhoneService')
jest.mock('../../services/telemetryService')

const auditService = new AuditService(null) as jest.Mocked<AuditService>
const pinPhoneService = new PinPhoneService(null) as jest.Mocked<PinPhoneService>
const telemetryService = { trackEvent: jest.fn() } as unknown as jest.Mocked<TelemetryService>

let app: Express

beforeEach(() => {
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

describe('GET /pin-phone/check-call-history', () => {
  it('should render the call history page with call records', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue({
      reference: 'REF123',
      prisonerId: user.userId,
      calls: [
        {
          id: 1,
          telephoneNumber: '07123456789',
          transactionStartTime: new Date('2026-03-13T15:45:00Z'),
          contactType: 'SOCIAL',
          durationSeconds: 735,
          costPence: 67,
          balancePence: 1000,
          contactName: 'Michael Smith',
        },
      ],
    })

    const response = await request(app).get(PATHS.CHECK_CALL_HISTORY).query({
      startDate: '2026-03-01',
      endDate: '2026-03-31',
      page: 0,
    })

    expect(response.status).toBe(200)
    expect(response.text).toContain('Michael Smith')
    expect(response.text).toContain('£0.67')
    expect(response.text).toContain('12 mins 15 secs')
  })

  it('should render the call history page with no records message when no call history exists', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue({
      reference: 'REF123',
      prisonerId: user.userId,
      calls: [],
    })

    const response = await request(app).get(PATHS.CHECK_CALL_HISTORY).query({
      startDate: '2026-03-01',
      endDate: '2026-03-31',
      page: 0,
    })

    expect(response.status).toBe(200)

    // Replace with whatever text exists in your Nunjucks template
    expect(response.text).toContain('You have no call history')
  })

  it('should handle pagination correctly', async () => {
    const calls = Array.from({ length: 15 }, (_, i) => ({
      id: i,
      telephoneNumber: `070000000${i}`,
      transactionStartTime: new Date('2026-03-13T15:45:00Z'),
      contactType: 'SOCIAL',
      durationSeconds: 60,
      costPence: 10,
      balancePence: 1000,
      contactName: `Contact ${i.toString().padStart(2, '0')}`,
    }))

    pinPhoneService.retrieveCallHistory.mockResolvedValue({
      reference: 'REF123',
      prisonerId: user.userId,
      calls,
    })

    const responsePage0 = await request(app).get(PATHS.CHECK_CALL_HISTORY).query({
      startDate: '2026-03-01',
      endDate: '2026-03-31',
      page: 0,
    })

    expect(responsePage0.status).toBe(200)
    expect(responsePage0.text).toContain('Contact 00')
    expect(responsePage0.text).toContain('Contact 09')
    expect(responsePage0.text).not.toContain('Contact 10')

    const responsePage1 = await request(app).get(PATHS.CHECK_CALL_HISTORY).query({
      startDate: '2026-03-01',
      endDate: '2026-03-31',
      page: 1,
    })

    expect(responsePage1.status).toBe(200)
    expect(responsePage1.text).not.toContain('Contact 09')
    expect(responsePage1.text).toContain('Contact 10')
    expect(responsePage1.text).toContain('Contact 14')
  })
})
