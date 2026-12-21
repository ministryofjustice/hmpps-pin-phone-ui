import { Router } from 'express'

import type { Services } from '../services'
import pinPhoneRoutes from './pin-phone/pin-phone-landing'
import buyPinPhoneCreditRoutes from './pin-phone/buy-pin-phone-credit'
import checkOrderDetailsRoutes from './pin-phone/check-order-details'
import buyCreditConfirmation from './pin-phone/buy-credit-confirmation'
import viewContacts from './pin-phone/view-contacts'
import viewCallHistoryRoutes from './pin-phone/view-call-history'
import requireFeatureFlag from '../middleware/featureFlag'
import viewTransactions from './pin-phone/transaction-history'
import contactCallHistoryRoutes from './pin-phone/contact-call-history'

export default function routes({ auditService, pinPhoneService, telemetryService }: Services): Router {
  const router = Router()

  router.get('/', async (req, res, _next) => {
    res.redirect('/pin-phone')
  })

  pinPhoneRoutes(router, auditService, telemetryService)
  buyPinPhoneCreditRoutes(router, auditService, pinPhoneService, telemetryService)
  checkOrderDetailsRoutes(router, auditService, pinPhoneService, telemetryService)
  buyCreditConfirmation(router, auditService, telemetryService)
  viewContacts(router, auditService, pinPhoneService, telemetryService)
  router.use('/pin-phone/view-call-history', requireFeatureFlag('view-call-history'))
  viewCallHistoryRoutes(router, auditService, pinPhoneService, telemetryService)
  contactCallHistoryRoutes(router, auditService, pinPhoneService, telemetryService)
  viewTransactions(router, auditService, pinPhoneService, telemetryService)
  return router
}
