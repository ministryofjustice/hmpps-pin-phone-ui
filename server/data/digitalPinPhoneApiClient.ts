import { RestClient, asSystem } from '@ministryofjustice/hmpps-rest-client'
import type { AuthenticationClient } from '@ministryofjustice/hmpps-auth-clients'
import config from '../config'
import logger from '../../logger'
import {
  CallHistoryRequest,
  CallHistoryResponse,
  CompleteCartResponse,
  CreateCartRequest,
  EnrichedPinPhonePrisoner,
  PaymentRequest,
  PolicyEvaluation,
  PolicyResult,
  PrisonerContact,
  TransactionHistory,
} from '../pinPhone.model'
import { PATHS } from '../constants/paths'

export default class DigitalPinPhoneApiClient extends RestClient {
  constructor(authenticationClient: AuthenticationClient) {
    super('Digital PinPhone API', config.apis.pinPhoneApi, logger, authenticationClient)
  }

  async createCart({ metadata }: CreateCartRequest): Promise<{ cart: { id: string } }> {
    return this.post(
      {
        path: PATHS.CREATE_CART,
        data: { metadata },
      },
      asSystem(),
    )
  }

  async evaluate(policyEvaluation: PolicyEvaluation): Promise<PolicyResult> {
    return this.post(
      {
        path: `/api/opa/evaluate`,
        data: { ...policyEvaluation },
      },
      asSystem(),
    )
  }

  async retrieveContacts(prisonerNumber: string): Promise<PrisonerContact[]> {
    return this.get(
      {
        path: `/api/prisoner-contacts/${prisonerNumber}`,
      },
      asSystem(),
    )
  }

  async retrievePrisonerBalances(prisonerNumber: string): Promise<EnrichedPinPhonePrisoner> {
    return this.get(
      {
        path: `/api/prisoner-enrichment/${prisonerNumber}`,
      },
      asSystem(),
    )
  }

  async addPinPhoneLineItem(cartId: string, creditAmount: number): Promise<{ cart: { id: string } }> {
    return this.post(
      {
        path: `/api/add-line-item/${cartId}`,
        data: { amount: creditAmount },
      },
      asSystem(),
    )
  }

  async completePayment(cartId: string, paymentRequest: PaymentRequest): Promise<CompleteCartResponse> {
    return this.post(
      {
        path: `/api/carts/${cartId}/checkout`,
        data: { ...paymentRequest },
      },
      asSystem(),
    )
  }

  async retrieveCallHistory(callHistoryRequest: CallHistoryRequest): Promise<CallHistoryResponse> {
    return this.post(
      {
        path: `/api/call-records`,
        data: { ...callHistoryRequest },
      },
      asSystem(),
    )
  }

  async fetchTransactionHistory(prn: string, month: number, year: number): Promise<TransactionHistory[]> {
    return this.get(
      {
        path: `/api/prisoner/${prn}/transaction-history`,
        query: {
          month,
          year,
        },
      },
      asSystem(),
    )
  }
}
