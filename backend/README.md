# RailBuddy backend setup

**Start with the full project ZIP on Windows.** It contains the matching React client, the backend, both dependency lockfiles and the AWS template. The backend-only ZIP is for running the API separately. An older React project will need the client changes in the full ZIP.

You can prove the connection logic with a laptop and no API key. The external train service and AWS each have a separate setup and verification step. Use test journeys and a dedicated test email. Keep keys and passwords on your machine.

## 1. Launch the full app

1. Install [Node.js LTS](https://nodejs.org/en/download) version 22.13 or newer and restart VS Code. In Windows File Explorer, right-click the ZIP and select **Extract All**. Use a short new path such as C:\Projects. Keep your earlier copy.
2. Choose **File → Open Folder** in VS Code. Select the inner RailBuddy folder that contains both package.json and the frontend and backend folders. Choose **Terminal → New Terminal → Command Prompt**. All Windows commands here use Command Prompt.
3. Double-click **START-WINDOWS.cmd** there for automatic setup, or run the commands below. Use one method at a time.

```cmd
node -v
npm -v
dir package.json
dir frontend\package.json
dir backend\package.json
npm run setup
npm test
npm run full
```

If either dir fails, stop. Run `dir /s /b package.json` in the extracted folder before installing and open the correct parent. Creating an empty package.json will hide the original ENOENT problem. Missing npm usually means VS Code needs restarting after Node installation. Use Command Prompt if PowerShell blocks npm.ps1.

**Pass when** both test suites pass and the terminal prints a local URL. Open that exact URL, usually [127.0.0.1 on port 4173](http://127.0.0.1:4173). Leave the terminal running. Use Ctrl+C to stop. Run `npm run full` after backend changes. For React development, build the backend once with `npm --prefix backend run build` and run `npm run dev`.

## 2. Prove the hard part with the server

Choose **Try passenger demo → Catch Next Train → Local journey monitor → Start server replay**. Use this panel for server tests. The separate 28-second planner demo runs in the browser. Hosted and offline demos use simulated data and do not start your Node server.

| Report | Expected result | What to show |
| --- | --- | --- |
| Start | Safe | Check the two legs, platform, walking time and actual stop. |
| 1 | Uncertain | The information gap matters before a confirmed miss. |
| 2 | High risk | Look at the first suggested backup, 22436. |
| 3 | High risk | A changed service replaces the suggestion with 12780. |
| 4 | Safe | The connection recovers and the inbox retains four events. |

Local replay advances about every seven seconds. **Next report** skips the wait. For a background check, start another replay, close the tab and reopen the same address after 35 seconds. Sign in with the same profile and expand the monitor. Keep the computer awake and the server running. Use **Stop watch** to remove a watch. Try changing the passenger stop to Mathura and using **Watch sample**. A train skipping Mathura must disappear from the alternatives.

Local data is in .railbuddy-data. The API uses a random bearer value per browser profile and local login. This is a single-machine demo. Keep it on loopback and avoid shared computers. Stopping a watch stops monitoring. Signing out alone leaves watches running.

## 3. Test the API separately

Skip this install if you completed stage 1. For the backend ZIP, open the extracted **backend** folder containing template.yaml. From the full project root use `cd backend`. All remaining backend commands assume this folder.

```cmd
dir package.json
npm ci
npm test
npm start
```

Visit [local health](http://127.0.0.1:8787/api/v1/health). Expect ok true and providerConfigured false before adding a key. In a second terminal in the **same backend folder** run the following.

```cmd
npm run smoke
```

Expect **PASS** after the replay. This test checks privacy across sessions, four alerts and removal of the watch. It only runs on loopback. To test the combined app instead, keep stage 1 running and set `set API_BASE=http://127.0.0.1:4173/api/v1` in the second terminal before the smoke test. Clear it with `set API_BASE=` afterward. The two servers use different data folders. Use the combined server for the React demo.

## 4. Connect railway data locally

The adapter targets [IndianRailAPI v2](https://indianrailapi.com/api-collection), a third-party educational sandbox for student and academic projects. Check its current terms, educational use, access, allowed caching, quota and charges before registering. Confirm schedule, live status and trains-between-stations access. This build was tested with fixtures. An authenticated provider response is still required to verify each operation. Some catalogue detail pages were unavailable during setup. Do not promise live coverage.

1. Stop the local server. In **backend** run `copy settings.example .env` once. If .env already exists, edit it instead. Set RAIL_API_KEY in that file. Leave LOCAL_ADMIN_TOKEN empty. Never put a key in a VITE_ variable, React, a screenshot, URL log, chat or Git. The upstream service uses a key in its request path.
2. Use a real train and stop from its schedule. Replace YYYY-MM-DD with the train's **origin departure date** in IST. The example numbers below are probe inputs. Confirm the service runs that day.

```cmd
npm run probe -- schedule 12565
npm run probe -- between 12565 DBG NDLS
npm run probe -- status 12565 DBG NDLS YYYY-MM-DD
```

3. Check that station codes appear in order. Verify that the status contains a recent observation timestamp, a numeric delay in minutes and the correct station. Repeat for the connecting train. If the provider uses different fields, update src/provider.ts and add a redacted fixture to test/backend.test.ts. Never replace a missing observation time with the time of the API request.
4. Return to the project root with `cd ..`, run `npm run full`, and choose **Local journey monitor → Monitor a railway provider journey**. Enter two five-digit numbers. **Board at** is your station, **Transfer at** is the shared station, and **Get off at** can be before the second train's terminus. Each start date belongs to the train's original starting station. Transfer date means scheduled arrival of the first train at the interchange. Allow 2–120 minutes to change platforms. Use a departure within the next 22 hours or up to two hours past. Verify one example against the station board. Return to `cd backend` for AWS.
5. Stop the watch after checking. The app can request both running reports and up to three candidate reports per refresh plus schedule and route lookups. Polling every minute can exhaust a small quota quickly. Review provider usage before enabling cloud polling.

**Pass when** both legs and your stop match a trusted timetable. PROVIDER identifies the external path, even if some fields are unknown. Check report age and the warning. CACHED means a prior result is retained after a failure. A missing key returns 503. Check access, quota or format on 502. Check dates and stop order on 422. Keep the rehearsal in SIMULATED mode if any check fails.

## 5. Prepare AWS safely

Use a sandbox account and one Region throughout. The examples use Mumbai, ap-south-1. Set a small [AWS budget alert](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-create.html) and an email recipient first. A budget alert does not cap charges. Ask the account administrator for an IAM Identity Center role permitted to deploy this stack, including IAM role creation and passing. Never use root access keys. Install [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) and [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html). Restart VS Code.

Run in **backend**. For SSO, obtain your start URL and SSO Region from your AWS administrator and name your CLI profile railbuddy. For an existing authorized profile, replace railbuddy in the commands and use the sign-in procedure for that profile.

```cmd
aws --version
sam --version
aws configure sso
aws sso login --profile railbuddy
aws sts get-caller-identity --profile railbuddy
npm run build
npm test
sam validate --lint --region ap-south-1 --profile railbuddy
sam build
```

**Pass when** the account and role are the ones you intended, all tests pass and SAM says Build Succeeded. The Node build bundles dependencies in build/cloud/index.js. SAM can report that package.json is absent from that bundle. Run the npm build before each SAM build. No Docker is needed for this workflow.

## 6. Deploy with automatic polling off

```cmd
sam deploy --guided --stack-name railbuddy-dev --profile railbuddy --region ap-south-1
```

| Prompt | First deployment |
| --- | --- |
| Stack and Region | railbuddy-dev and ap-south-1 |
| WebOrigin | http://127.0.0.1:4173 for npm run full. Use the exact browser origin with no trailing slash. The template default uses development port 5173. |
| RailSecretArn | Leave empty |
| NotificationUser | Leave empty |
| EnablePolling | false |
| Confirm changes | Yes. Review the proposed resources and costs before deploying. |
| IAM role creation | Allow only after reviewing template.yaml and the change set. Keep rollback enabled and JWT authorization in place. |
| Save configuration | Save locally for repeat deployments. Keep samconfig.toml out of Git. |

SAM creates the resources together. Avoid creating additional copies in the console. Verify CloudFormation shows CREATE_COMPLETE and record the Outputs. To read them again use the following.

```cmd
aws cloudformation describe-stacks --stack-name railbuddy-dev --region ap-south-1 --profile railbuddy --query "Stacks[0].Outputs" --output table
```

API Gateway checks Cognito tokens. The API Lambda saves watches in DynamoDB. When enabled, EventBridge Scheduler calls a Lambda every minute to find due journeys. The EventBridge bus routes JourneyDue events to the evaluation Lambda. Conditional writes reject duplicate updates. DynamoDB Streams triggers the delivery Lambda for new alerts. SNS can email the designated account. SQS receives failed stream invocation metadata after retries.

## 7. Connect React and test login

Use the full project. In the **RailBuddy root**, run `copy frontend\cloud-settings.example frontend\.env.local` once. Edit the file in VS Code.

| Setting | Where to get it |
| --- | --- |
| VITE_API_BASE_URL | Exact ApiBase output including /api/v1 |
| VITE_COGNITO_CLIENT_ID | ClientId output |
| VITE_COGNITO_REGION | ap-south-1 |

Run `npm run full` again. **Sign up** as a passenger using a test email you control and a unique password with at least ten characters, an uppercase letter, a lowercase letter and a digit. Enter the emailed verification code. Sign in again if needed. Look in Cognito under the pool matching UserPoolId. Record the user's **sub** attribute for stage 8. Grant **Admin** only to a trusted operator. Grant **RailTesters** only to testers allowed to spend provider quota. Sign out and back in after group changes.

**Pass when** AWS journey monitor can create a server replay and **Next report** advances it. Verify the journey row and version in the TableName output table. Automatic evaluation remains off. A 401 usually means sign in again. A 403 can mean missing group membership. For a browser CORS error compare scheme, hostname and port to WebOrigin. If port 4173 is busy, stop the other local server or update WebOrigin. Keep a clean second extraction without .env.local for offline fallback.

## 8. Enable one email tester and scheduled monitoring

1. In SNS, open the standard topic matching AlertTopicArn. Create **one Email subscription** using the test passenger's own address. Confirm the subscription from that mailbox. Verify no other subscribers. Every subscriber to this topic can see its messages. Other passengers have in-app inboxes only.
2. Optional after successful stage 4 probes, create a Secrets Manager secret in the same Region. Choose **Other type of secret → Plaintext**. Store just the key string without JSON, labels or quotes. Use the default encryption key and copy the full ARN. The server can cache the key for five minutes. Leave the ARN empty to run only simulated journeys.
3. From **backend**, repeat the build and guided deployment. Retain the same stack, Region and WebOrigin. Enter the dedicated passenger's **sub** as NotificationUser, the optional secret ARN as RailSecretArn and true for EnablePolling. Check the proposed changes before accepting.

```cmd
npm run build
sam build
sam deploy --guided --stack-name railbuddy-dev --profile railbuddy --region ap-south-1
```

4. Start a fresh AWS server replay. Leave **Next report** alone. Close the browser. Allow several minutes for the four steps. Check the test inbox and spam folder. Reopen the same account and review the alert history. CloudWatch logs should show dispatched counts, risk changes and a publish for the designated tester. To inspect the evaluator use the following.

```cmd
sam logs -n EvaluateFunction --stack-name railbuddy-dev --region ap-south-1 --profile railbuddy --tail
```

**Pass when** the journey version increases without a manual click and the intended tester receives a matching email. If stuck, inspect Scheduler state, the Due index, EventBridge rule, Lambda errors and DynamoDB stream trigger in order. If only email fails, check NotificationUser, confirmed subscription, mute state, DeliveryFunction logs and the DeadLetters queue. SNS acceptance does not prove inbox delivery. Standard SNS may redeliver. The delivery handler skips superseded or expired alerts. Use the journey inbox as the history.

## 9. Present and clean up

Show how a report gap and a longer walk change the decision, then show a backup that stops at the passenger's actual destination. Use the fast local replay on stage. Bring a recording of the independently verified AWS run if venue internet is unreliable. Show evidence of an alert arriving with the browser closed. Label every simulated result. Acknowledge missing station layout data and that the provider search is bounded. Never claim guaranteed seats, field accuracy, real ticket changes or guaranteed delivery.

Stop watches and set EnablePolling back to false by redeploying if the stack will remain. To remove the sandbox after saving any needed evidence, confirm the account and stack name again. The following command can delete users, records and resources. Review the confirmation prompts.

```cmd
sam delete --stack-name railbuddy-dev --region ap-south-1 --profile railbuddy
```

Check CloudFormation deletion status. Review any remaining CloudWatch logs, SAM staging bucket objects, external secret and provider subscription. Remove only the demo resources you own. Rename frontend/.env.local outside the project and restart to return to local mode.

## Scope and limits

- Server work covers two-leg monitoring, stop validation, estimated transfer time, alerts, backup comparison, saved choices and a shared simulated incident for 12002. Luggage lockers, Quick Essentials, offline video and operational rerouting retain their demo workflows. No payments, locker hardware, real freight dispatch, ticketing or SMS are included.
- In provider mode the passenger enters walking time. The rule adds a three-minute boarding buffer and an allowance for report age and increasing delay. It avoids relying on the second train staying late. Reports at least 30 minutes old cannot establish a safe connection. A missing platform reduces confidence. A later platform change can trigger its own alert. This is a heuristic to validate with real data.
- The demo permits up to six active watches per account under normal use. The cloud scheduler takes up to 100 due items per tick. Before a public rollout, restrict registration, add hard quota enforcement, load testing, monitoring alarms, private delivery per user, independent evaluation and a data-retention review. Local file storage is for one process only.
- The backend ZIP includes **docs/API.md** for payloads, routes and provider requirements. Inspect **src/decision.ts** for thresholds, **src/provider.ts** for the external format and **template.yaml** for infrastructure.
