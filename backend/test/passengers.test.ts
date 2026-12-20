import {test} from 'node:test'
import assert from 'node:assert/strict'
import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider'
import { SNSClient } from '@aws-sdk/client-sns'
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb'
import { api, reserve } from '../src/cloud'
import { personalTopic } from '../src/passengers'
import { Railway } from '../src/provider'

test('Only confirmed verified passengers can search without a group. Admin remains restricted', async t=>{
  let verified = false
  t.mock.method(CognitoIdentityProviderClient.prototype,'send',async()=>({
    Enabled:true, UserStatus:'CONFIRMED', UserAttributes:[
      {Name:'sub',Value:'alice'},{Name:'email',Value:'a@example.org'},
      {Name:'email_verified',Value:String(verified)}]
  }))
  const lookup=t.mock.method(Railway.prototype,'lookup',async()=>[])
  const request = (path:string)=>api({rawPath:'/api/v1/'+path,requestContext:{
    http:{method:'GET'},authorizer:{jwt:{claims:{sub:'alice',token_use:'access'}}}}})
  assert.equal((await request('rail/schedule')).statusCode,403)
  assert.equal(lookup.mock.callCount(),0)
  verified=true
  assert.equal((await request('rail/schedule')).statusCode,200)
  assert.equal((await request('admin/dashboard')).statusCode,403)
})
test('Passenger topics are isolated and mixed subscriptions fail closed',async t=>{
  process.env.PERSONAL_PREFIX='arn:aws:sns:region:account:rb-'
  const sns=new SNSClient({})
  const arns:string[]=[]
  let mixed=false
  t.mock.method(sns,'send',async(cmd:any)=>{
    const arn=cmd.input.TopicArn
    if (!arn) return {}
    arns.push(arn)
    const entry={Protocol:'email',Endpoint:'a@example.org',SubscriptionArn:arn+':confirmed'}
    return {Subscriptions:mixed?[entry,entry]:[entry]}
  })
  assert.equal(await personalTopic(sns,'alice','a@example.org',true),arns[0])
  await personalTopic(sns,'bob','a@example.org',true)
  assert.notEqual(arns[0],arns[1])
  assert.equal(await personalTopic(sns,'bob','b@example.org',false),'blocked')
  mixed=true
  assert.equal(await personalTopic(sns,'alice','a@example.org',false),'blocked')
})
test('Daily request cap rejects an exhausted passenger',async t=>{
  t.mock.method(DynamoDBDocumentClient.prototype,'send',async(cmd:any)=>{
    assert.equal(cmd.input.Key.pk,'USAGE#alice')
    throw Object.assign(Error(),{name:'ConditionalCheckFailedException'})
  })
  await assert.rejects(reserve('alice'),{status:429})
})
