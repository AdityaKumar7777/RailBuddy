# RailBuddy HTTP API

Use the local base http://127.0.0.1:8787/api/v1 or append /api/v1 to the integrated local origin. In AWS use the ApiBase output as supplied. Send JSON and an Authorization header of the form `Bearer TOKEN`. The local token is a randomly generated value of 32–128 letters, digits, underscores or hyphens reused for one local profile. See scripts/smoke.mjs. Cloud requests require a Cognito access token for this client. Keep tokens private.

## Create a watch

Send **POST /journeys**. The server assigns an owner and ID. Use the returned id as {id} below. This fixed simulation exercises the four report transitions without contacting a provider.

```json
{
  "mode": "demo",
  "incoming": "11072",
  "final": "12004",
  "to": "AGC",
  "date": "2026-12-18",
  "profile": "Standard",
  "priority": "Earliest arrival",
  "notify": true,
  "replay": true
}
```

For a normal simulated watch select compatible codes from GET /catalog and set replay to false. The sample timetable is fictional. For provider mode replace every illustrative value below using an actual timetable. Use the station where the passenger gets off as to. The final field is a train number. All dates use IST. The route must contain the stops in order.

```json
{
  "mode": "provider",
  "incoming": "12345",
  "firstRun": "2026-12-17",
  "origin": "BSB",
  "from": "NDLS",
  "date": "2026-12-18",
  "final": "12346",
  "secondRun": "2026-12-18",
  "to": "AGC",
  "walkMinutes": 18,
  "notify": true
}
```

The response includes id, version, input, result, alerts and expires. Times are Unix milliseconds. Durations are minutes. Treat null as unknown. Display result.source, report age, status, reason, platform, walk, margin and destinationArrival. Options are ordered suggestions. The provider path ranks by earliest estimated arrival and uses walkMinutes. Sample-only fare and walking preferences do not change real fares or infer station geometry. Server data uses SIMULATED, PROVIDER or CACHED.

## Operations

| Method and path | Request or result |
| --- | --- |
| GET /health | Local only, no token required. Key presence is not a connection check. |
| GET /catalog | Sample timetable and stops |
| GET /journeys | Your active watches |
| GET /journeys/{id} | Current watch |
| GET /journeys/{id}/risk | Latest decision |
| GET /journeys/{id}/alternatives | Current reachable options |
| GET /journeys/{id}/alerts | Up to 20 most recent notices, newest first |
| POST /journeys/{id}/next | Empty body advances an unfinished server replay |
| PUT /journeys/{id}/alerts | `{"enabled":false}` mutes future alerts. Set true to resume. |
| PUT /journeys/{id}/backup | `{"train":"22436"}` for a currently listed option. Use null to clear. |
| DELETE /journeys/{id} | Stop monitoring, including further notifications. Record expires later. |
| GET /admin/dashboard | Admin only, sample 12002 impact |
| POST /admin/incident | Admin only, `{"on":true}` for one hour or false to reset. Affects simulated 12002 watches on their next evaluation. |

Cloud admin requests need the Admin group. Local API admin requests require a separately configured, strong random LOCAL_ADMIN_TOKEN as bearer. The local admin UI only runs the browser demonstration. The AWS client submits the incident to the server.

## Provider operations

Use GET /rail/ followed by the operation and the query parameters below. For example, `GET /rail/schedule?train=12565`. In AWS the RailTesters group is required. All requests go through the backend. Dates use YYYY-MM-DD, train numbers use five digits, and station codes use two to five letters. The probe command uses the positional order operation, train, from, to, date, class. Unused arguments in earlier slots can keep the example values.

| Operation | Query fields | Cache | Integration |
| --- | --- | --- | --- |
| schedule | train | 1 hour | Ordered stops with arrival and departure offsets from origin midnight |
| status | train, date, from | 60 seconds | Observation at the specified stop. The monitor reads arrival for the first leg and departure for the second. |
| between | from, to | 30 minutes | Candidate trains for the passenger's route |
| fare | train, from, to | 30 minutes | Optional general quota lookup |
| seats | train, from, to, date, class | 2 minutes | Optional general quota lookup, default class 3A |
| cancelled | date | 5 minutes | Optional list of cancelled trains |
| station | from | 2 minutes | Optional four-hour station lookup |

Only the first three operations feed the watch. An optional operation must be verified against the subscribed API contract before use. Provider alternatives inspect up to three other services from the route response on the departure day, within six hours. A train needs a matching stop, enough walking time and a usable recent report. No result does not rule out other trains. Confirm tickets, stop changes and service at the station.

## Error handling

| Code | What to do |
| --- | --- |
| 400 or 413 | Use valid JSON, the documented fields and a short request under 8 KB |
| 401 or 403 | Sign in again, check group, token type and allowed origin |
| 404 | Check route, watch ID, owner, expiry and replay step |
| 409 | Reload before retrying or stop an older watch |
| 422 | Correct station order, dates or backup |
| 429 | Back off and check API Gateway limits |
| 502 or 503 | Check provider, access, secret and quota. Avoid rapid retries. |
| 500 | Check configuration and function logs without copying keys or user data |

Demo watches expire after four hours. Provider watches end two hours after scheduled departure, subject to a 24-hour cap. Stored journey TTL adds a day for cleanup. DynamoDB expiration is asynchronous. Local cleanup occurs on a later write. Revoke the API key separately when testing is complete.
