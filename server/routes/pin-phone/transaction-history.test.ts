import type { Express } from 'express'
import request from 'supertest'
import { appWithAllRoutes } from '../testutils/appSetup'
import AuditService from '../../services/auditService'
import PinPhoneService from '../../services/pinPhoneService'
import { PATHS } from '../../constants/paths'
import { TransactionHistory } from '../../pinPhone.model'
import TelemetryService from '../../services/telemetryService'

jest.mock('../../services/pinPhoneService')
jest.mock('../../services/telemetryService')

const auditService = new AuditService(null) as jest.Mocked<AuditService>
const pinPhoneService = new PinPhoneService(null) as jest.Mocked<PinPhoneService>
const telemetryService = { trackEvent: jest.fn() } as unknown as jest.Mocked<TelemetryService>

let app: Express

const history: TransactionHistory[] = [
  {
    date: '10 November 2026',
    time: '10.15 AM',
    amount: '£2.50',
  },
  {
    date: '11 November 2026',
    time: '10.15 AM',
    amount: '£2.50',
  },
]

beforeEach(() => {
  app = appWithAllRoutes({
    services: {
      auditService,
      pinPhoneService,
      telemetryService,
    },
  })
})

afterEach(() => {
  jest.resetAllMocks()
})

describe('GET transaction-history', () => {
  it('should render the view transaction page with transactions sorted by date', async () => {
    pinPhoneService.retrieveTransactions.mockResolvedValue(history)

    const response = await request(app).get(PATHS.VIEW_TRANSACTION)

    expect(response.status).toBe(200)
    expect(response.text).toContain('10 November 2026')
    expect(response.text).toContain('10.15 AM')
    expect(response.text).toContain('£2.50')
    expect(response.text).toContain('11 November 2026')
    expect(response.text).toContain('10.15 AM')
    expect(response.text).toContain('£2.50')
    expect(pinPhoneService.retrieveTransactions).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(Number),
      expect.any(Number),
    )
  })

  it('should render the view transactions page with "no transactions" message when no transactions exist', async () => {
    pinPhoneService.retrieveTransactions.mockResolvedValue([])
    const response = await request(app).get(PATHS.VIEW_TRANSACTION)

    expect(response.status).toBe(200)
    expect(response.text).toContain('You have no transaction history.')
    expect(pinPhoneService.retrieveTransactions).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(Number),
      expect.any(Number),
    )
  })
})
