import { HmppsUser } from '../../interfaces/hmppsUser'
import { CallHistoryRecord, TransactionHistory } from '../../pinPhone.model'

export declare module 'express-session' {
  // Declare that the session will potentially contain these additional fields
  interface SessionData {
    returnTo: string
    requestedCreditAmountPounds: string
    amountType: string
    currentCreditPence: number
    cartId: string
    allContacts: PrisonerContact[]
    callRecords: CallHistoryRecord[]
    allTransactions: TransactionHistory[]
    contactName: string
    contactType: string
    contactRelation: string
    phoneNumber: string
  }
}

export declare global {
  namespace Express {
    interface User {
      username: string
      token: string
      authSource: string
    }

    interface Request {
      verified?: boolean
      id: string
      logout(done: (err: unknown) => void): void
    }

    interface Locals {
      user: HmppsUser
      cspNonce: string
      csrfToken: string
      asset_path: string
      applicationName: string
      environmentName: string
      environmentNameColour: string
      appInsightsConnectionString?: string
      appInsightsApplicationName?: string
      buildNumber?: string
    }
  }
}
