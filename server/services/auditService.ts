import HmppsAuditClient, { AuditEvent } from '../data/hmppsAuditClient'

export enum Page {
  PIN_PHONE_LANDING = 'PIN_PHONE_LANDING',
  PIN_PHONE_BUY_CREDITS = 'PIN_PHONE_BUY_CREDITS',
  PIN_PHONE_CHECK_ORDER_DETAILS = 'PIN_PHONE_CHECK_ORDER_DETAILS',
  PIN_PHONE_BUY_CONFIRMATION = 'PIN_PHONE_BUY_CONFIRMATION',
  VIEW_CONTACTS = 'VIEW_CONTACTS',
  VIEW_CALL_HISTORY = 'VIEW_CALL_HISTORY',
  VIEW_SPECIFIC_CALL_HISTORY = 'VIEW_SPECIFIC_CALL_HISTORY',
  VIEW_TRANSACTIONS = 'VIEW_TRANSACTIONS',
  SOCIAL_CONTACT = 'SOCIAL_CONTACT',
  OFFICIAL_CONTACT = 'OFFICIAL_CONTACT',
}

export interface PageViewEventDetails {
  who: string
  subjectId?: string
  subjectType?: string
  correlationId?: string
  details?: object
}

export default class AuditService {
  constructor(private readonly hmppsAuditClient: HmppsAuditClient) {}

  async logAuditEvent(event: AuditEvent) {
    await this.hmppsAuditClient.sendMessage(event)
  }

  async logPageView(page: Page, eventDetails: PageViewEventDetails) {
    const event: AuditEvent = {
      ...eventDetails,
      what: `PAGE_VIEW_${page}`,
    }
    await this.hmppsAuditClient.sendMessage(event)
  }
}
