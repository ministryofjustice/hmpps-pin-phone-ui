// import type { Express } from 'express'
// import request from 'supertest'
//
// import { appWithAllRoutes, user } from '../testutils/appSetup'
// import AuditService from '../../services/auditService'
// import PinPhoneService from '../../services/pinPhoneService'
// import { PATHS } from '../../constants/paths'
// import TelemetryService from '../../services/telemetryService'
//
// jest.mock('../../services/auditService')
// jest.mock('../../services/pinPhoneService')
// jest.mock('../../services/telemetryService')
//
// const auditService = new AuditService(null) as jest.Mocked<AuditService>
// const pinPhoneService = new PinPhoneService(null) as jest.Mocked<PinPhoneService>
// const telemetryService = { trackEvent: jest.fn() } as unknown as jest.Mocked<TelemetryService>
//
// let app: Express
//
// beforeEach(() => {
//   app = appWithAllRoutes({
//     services: {
//       auditService,
//       pinPhoneService,
//       telemetryService,
//     },
//     userSupplier: () => user,
//   })
// })
//
// afterEach(() => {
//   jest.resetAllMocks()
// })
//
// describe('GET /pin-phone/view-call-history', () => {
//   it('should render the call history page with call records', async () => {
//     pinPhoneService.retrieveCallHistory.mockResolvedValue({
//       reference: 'REF123',
//       prisonerId: user.userId,
//       calls: [
//         {
//           id: 1,
//           phoneNumber: '07123456789',
//           callTime: new Date('2026-03-13T15:45:00Z'),
//           contactTypeDescription: 'SOCIAL',
//           duration: 735,
//           costPence: 67,
//           balancePence: 1000,
//           contactName: 'Michael Smith',
//           prisonCode: 'DIHI',
//           type: '1'
//         },
//       ],
//     })
//
//     const response = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({
//       startDate: '2026-03-01',
//       endDate: '2026-03-31',
//       page: 0,
//     })
//
//     expect(response.status).toBe(200)
//     expect(response.text).toContain('Michael Smith')
//     expect(response.text).toContain('£0.67')
//     expect(response.text).toContain('12 mins 15 secs')
//   })
//
//   it('should render the call history page with no records message when no call history exists', async () => {
//     pinPhoneService.retrieveCallHistory.mockResolvedValue({
//       reference: 'REF123',
//       prisonerId: user.userId,
//       calls: [],
//     })
//
//     const response = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({
//       startDate: '2026-03-01',
//       endDate: '2026-03-31',
//       page: 0,
//     })
//
//     expect(response.status).toBe(200)
//
//     // Replace with whatever text exists in your Nunjucks template
//     expect(response.text).toContain('You have no call history')
//   })
//
//   it('should handle pagination correctly', async () => {
//     const calls = Array.from({ length: 15 }, (_, i) => ({
//       id: i,
//       phoneNumber: `070000000${i}`,
//       callTime: new Date('2026-03-13T15:45:00Z'),
//       contactTypeDescription: 'SOCIAL',
//       duration: 60,
//       costPence: 10,
//       balancePence: 1000,
//       contactName: `Contact ${i.toString().padStart(2, '0')}`,
//       type: '1'
//     }))
//
//     pinPhoneService.retrieveCallHistory.mockResolvedValue({
//       reference: 'REF123',
//       prisonerId: user.userId,
//       calls,
//     })
//
//     const responsePage0 = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({
//       startDate: '2026-03-01',
//       endDate: '2026-03-31',
//       page: 0,
//     })
//
//     expect(responsePage0.status).toBe(200)
//     expect(responsePage0.text).toContain('Contact 00')
//     expect(responsePage0.text).toContain('Contact 09')
//     expect(responsePage0.text).not.toContain('Contact 10')
//
//     const responsePage1 = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({
//       startDate: '2026-03-01',
//       endDate: '2026-03-31',
//       page: 1,
//     })
//
//     expect(responsePage1.status).toBe(200)
//     expect(responsePage1.text).not.toContain('Contact 09')
//     expect(responsePage1.text).toContain('Contact 10')
//     expect(responsePage1.text).toContain('Contact 14')
//   })
// })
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
const telemetryService = {
  trackEvent: jest.fn(),
} as unknown as jest.Mocked<TelemetryService>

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

describe('GET /pin-phone/view-call-history', () => {
  const startDate = '2026-11-10'
  const endDate = '2026-12-10'

  const createCallRecord = (overrides: Record<string, unknown> = {}) => ({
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

  const createCallHistoryResponse = (calls: ReturnType<typeof createCallRecord>[]) => ({
    reference: 'REF123',
    prisonerId: user.userId,
    calls,
  })

  it('should render the call history page with call records', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue(
      createCallHistoryResponse([
        createCallRecord({
          duration: 735,
          costPence: 67,
          balancePence: 1000,
        }),
      ]),
    )

    const response = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({
      startDate,
      endDate,
      page: 0,
    })

    expect(response.status).toBe(200)
    expect(response.text).toContain('View Call History')
    expect(response.text).toContain('Michael Smith')
    expect(response.text).toContain('10/12/2026')
    expect(response.text).toContain('10:58')
    expect(response.text).toContain('£0.67')
    expect(response.text).toContain('12 mins 15 secs')
    expect(response.text).toContain('1 total results')

    expect(pinPhoneService.retrieveCallHistory).toHaveBeenCalledTimes(1)
  })

  it('should render call records with empty contact details', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue(
      createCallHistoryResponse([
        createCallRecord({
          contactName: '',
          contactTypeDescription: '',
        }),
      ]),
    )

    const response = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({
      startDate,
      endDate,
      page: 0,
    })

    expect(response.status).toBe(200)
    expect(response.text).toContain('View Call History')
    expect(response.text).toContain('10/12/2026')
    expect(response.text).toContain('10:58')
    expect(response.text).toContain('£0.10')
    expect(response.text).toContain('0 mins 23 secs')
    expect(response.text).toContain('1 total results')

    expect(pinPhoneService.retrieveCallHistory).toHaveBeenCalledTimes(1)
  })

  it('should render the call history page with no records message when no call history exists', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue(createCallHistoryResponse([]))

    const response = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({
      startDate,
      endDate,
      page: 0,
    })

    expect(response.status).toBe(200)
    expect(response.text).toContain('View Call History')
    expect(response.text).toContain('You have no call history')

    expect(response.text).not.toContain('Michael Smith')

    expect(pinPhoneService.retrieveCallHistory).toHaveBeenCalledTimes(1)
  })

  it('should handle pagination correctly', async () => {
    const calls = Array.from({ length: 15 }, (_, i) =>
      createCallRecord({
        id: 2147524003 + i,
        phoneNumber: `070000000${i.toString().padStart(2, '0')}`,
        contactName: `Contact ${i.toString().padStart(2, '0')}`,
        duration: 60,
        costPence: 10,
        balancePence: 1000,
      }),
    )

    pinPhoneService.retrieveCallHistory.mockResolvedValue(createCallHistoryResponse(calls))

    const responsePage0 = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({
      startDate,
      endDate,
      page: 0,
    })

    expect(responsePage0.status).toBe(200)
    expect(responsePage0.text).toContain('Contact 00')
    expect(responsePage0.text).toContain('Contact 09')
    expect(responsePage0.text).not.toContain('Contact 10')
    expect(responsePage0.text).not.toContain('Contact 14')

    expect(responsePage0.text).toContain('Showing 1 to 10 of 15 total results')

    const responsePage1 = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({
      startDate,
      endDate,
      page: 1,
    })

    expect(responsePage1.status).toBe(200)
    expect(responsePage1.text).not.toContain('Contact 00')
    expect(responsePage1.text).not.toContain('Contact 09')
    expect(responsePage1.text).toContain('Contact 10')
    expect(responsePage1.text).toContain('Contact 14')

    expect(responsePage1.text).toContain('Showing 11 to 15 of 15 total results')

    expect(pinPhoneService.retrieveCallHistory).toHaveBeenCalledTimes(2)
  })

  it('should render a single call record correctly', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue(createCallHistoryResponse([createCallRecord()]))

    const response = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({
      startDate,
      endDate,
      page: 0,
    })

    expect(response.status).toBe(200)
    expect(response.text).toContain('Michael Smith')
    expect(response.text).toContain('10/12/2026')
    expect(response.text).toContain('10:58')
    expect(response.text).toContain('£0.10')
    expect(response.text).toContain('0 mins 23 secs')
    expect(response.text).toContain('1 total results')
  })

  it('should default to the first page when no page parameter is provided', async () => {
    pinPhoneService.retrieveCallHistory.mockResolvedValue(createCallHistoryResponse([createCallRecord()]))

    const response = await request(app).get(PATHS.VIEW_CALL_HISTORY).query({
      startDate,
      endDate,
    })

    expect(response.status).toBe(200)
    expect(response.text).toContain('Michael Smith')
    expect(response.text).toContain('£0.10')
    expect(response.text).toContain('1 total results')

    expect(pinPhoneService.retrieveCallHistory).toHaveBeenCalledTimes(1)
  })
})
