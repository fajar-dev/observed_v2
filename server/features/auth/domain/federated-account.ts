/** Verified provider identity plus the policy and original session that authorize its account binding. */
export type FederatedAccountInput = {
  provider: string
  subject: string
  email: string
  name: string
  allowSignup: boolean
  identityScope?: string
  providerRevision?: string
  link?: {
    userId: string
    sessionId?: string
  }
}
