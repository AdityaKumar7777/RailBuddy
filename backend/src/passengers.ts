import { createHash } from 'node:crypto'
import { AdminGetUserCommand, CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider'
import { CreateTopicCommand, ListSubscriptionsByTopicCommand, SNSClient, SubscribeCommand } from '@aws-sdk/client-sns'
import { Problem } from './types'

const directory = new CognitoIdentityProviderClient({})
export async function verifiedEmail(sub: string) {
  try {
    const user = await directory.send(new AdminGetUserCommand({
      UserPoolId: process.env.POOL_ID, Username: sub,
    }))
    const attrs = Object.fromEntries((user.UserAttributes || []).map(a => [a.Name, a.Value]))
    if (user.Enabled && user.UserStatus === 'CONFIRMED' && attrs.sub === sub &&
        attrs.email_verified === 'true' && attrs.email) return attrs.email
  } catch (e) {
    if ((e as Error).name !== 'UserNotFoundException')
      throw new Problem(503, 'Unable to check your account. Please retry.')
  }
  throw new Problem(403, 'Verify your RailBuddy email and sign in again.')
}

// A changed address must confirm a new subscription. Never use a client-supplied endpoint.
export async function personalTopic(sns: SNSClient, sub: string, email: string, enroll: boolean) {
  const digest = createHash('sha256').update(JSON.stringify([sub,email])).digest('hex')
  const legacy = sub === process.env.DEMO_SUB
  const arn = legacy ? process.env.TOPIC! : process.env.PERSONAL_PREFIX + digest
  if (enroll && !legacy)
    await sns.send(new CreateTopicCommand({Name: arn.split(':').pop()}))
  const {Subscriptions = [], NextToken} = await sns.send(new ListSubscriptionsByTopicCommand({TopicArn:arn}))
  if (NextToken || Subscriptions.length > 1) return 'blocked'
  const entry = Subscriptions[0]
  if (entry) {
    if (entry.Protocol !== 'email' || entry.Endpoint !== email) return 'blocked'
    return entry.SubscriptionArn?.startsWith(arn + ':') ? arn : 'pending'
  }
  if (!enroll || legacy) return 'blocked'
  await sns.send(new SubscribeCommand({TopicArn:arn, Protocol:'email', Endpoint:email}))
  return 'pending'
}
