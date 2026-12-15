import { DigitalPinPhoneApiClient } from '../data'
import {
  CallHistoryRequest,
  CreateCartRequest,
  PaymentRequest,
  PolicyEvaluation,
  PolicyResult,
} from '../pinPhone.model'

export default class PinPhoneService {
  constructor(private readonly digitalPinPhoneApiClient: DigitalPinPhoneApiClient) {}

  createCart(createCartRequest: CreateCartRequest) {
    return this.digitalPinPhoneApiClient.createCart(createCartRequest)
  }

  evaluateRules(policyEvaluation: PolicyEvaluation): Promise<PolicyResult> {
    return this.digitalPinPhoneApiClient.evaluate(policyEvaluation)
  }

  retrieveContacts(prisonerNumber: string) {
    return this.digitalPinPhoneApiClient.retrieveContacts(prisonerNumber)
  }

  retrievePrisonerBalances(prisonerNumber: string) {
    return this.digitalPinPhoneApiClient.retrievePrisonerBalances(prisonerNumber)
  }

  addPinPhoneLineItem(cartId: string, creditAmount: number) {
    return this.digitalPinPhoneApiClient.addPinPhoneLineItem(cartId, creditAmount)
  }

  completePayment(cartId: string, paymentRequest: PaymentRequest) {
    return this.digitalPinPhoneApiClient.completePayment(cartId, paymentRequest)
  }

  retrieveCallHistory(callHistoryRequest: CallHistoryRequest) {
    return this.digitalPinPhoneApiClient.retrieveCallHistory(callHistoryRequest)
  }

  retrieveTransactions(prisonerNumber: string, month: number, year: number) {
    return this.digitalPinPhoneApiClient.fetchTransactionHistory(prisonerNumber, month, year)
  }
}
