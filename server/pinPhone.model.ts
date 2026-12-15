export interface CreateCartRequest {
  metadata: {
    prison_id: string
    offender_no: string
  }
}

export interface PolicyEvaluation {
  input: {
    productId: string
    currentBalance: number
    creditLimit: number
    creditRequested: number
  }
}

export interface PolicyResult {
  result: {
    hidden: boolean
    decision: 'ALLOW' | 'DENY'
    creditLimit: number
    maxAvailableCredit: number
    warnings: string[]
  }
}

export interface PrisonerContact {
  prisonerId: string
  id: number
  name: string
  phoneNumber: string
  controlStatus: boolean
  callAllowed: boolean
  legal: boolean
  allowMonitor: boolean
  alert: boolean
  override: boolean
  contactType: string
  contactTypeDescription: string
}

export interface EnrichedPinPhonePrisoner {
  prisoner: PrisonerSearchResponse
  prisonerBalance: BalanceResponse | null
  prisonerBtBalance: BtPinPhoneResponse | null
}

export interface PrisonerSearchResponse {
  prisonerNumber: string
  prisonId: string | null
  prisonName: string | null
  bookNumber: string | null
  bookingId: string | null
  dateOfBirth: string | null
  youthOffender: boolean | null
  gender: string | null
}

export interface BalanceResponse {
  spendsPence: number
  cashPence: number
  savingsPence: number
  damageObligationsPence: number
  currency: string
}

export interface BtPinPhoneResponse {
  reference: string
  prisonerId: string
  balancePence: number
  creditLimitPence: number
  isFn: boolean
}

export interface PaymentRequest {
  offenderNo: string
  amountPence: number
  prisonId: string
}

export interface CompleteCartResponse {
  paymentSuccessful: boolean
  orderStatusRecorded: boolean
  orderId: string | null
  cartId: string
}

export interface CallHistoryRequest {
  reference: string
  prisonerId: string
  startDate: Date
  endDate: Date
  pageSize: number
  pageNumber: number
}

export type CallHistoryResponse = CallHistoryRecord[]

export interface CallHistoryRecord {
  id: number
  phoneNumber: string
  callTime: Date | null
  duration: number
  costPence: number
  balancePence: number
  type: number
  contactName: string
  contactTypeDescription: string
  prisonCode: string
}
export interface TransactionHistory {
  date: string
  time: string
  amount: string
}
