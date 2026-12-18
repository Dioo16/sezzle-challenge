# Sezzle Scientific Calculator

A scientific calculator with a React screen and a Go API. The browser never evaluates an expression. It sends the text to `POST /api/v1/evaluate`, and the API is the only place that does the math.

The API is a small HTTP service on `net/http`. It has no runtime dependencies. The only third-party module is Godog, and that is used only by the feature tests.

## Run it

Prerequisites for a local run: Go `1.24+` and Node.js `22+`. Docker Compose is enough if you do not want to install those.

### Docker Compose

```bash
docker compose up --build
```

- UI: `http://localhost:3000`
- API: `http://localhost:8080`

Nginx serves the built frontend and proxies `/api` and `/health` to the API container. The API container starts first and must pass `GET /health` before the UI container starts.

```bash
docker compose down
```

### Locally

Start the API:

```bash
cd backend
go run ./cmd/api
```

It listens on `http://localhost:8080`.

Start the UI:

```bash
cd frontend
npm install
npm run dev
```

The UI is at `http://localhost:5173`. Vite proxies `/api` and `/health` to `http://localhost:8080`.

### Environment

Copy `.env.example` when you want to override the defaults. Docker Compose reads it. A local `go run` reads the process environment directly.

| Variable | Default | Used by |
| --- | --- | --- |
| `PORT` | `8080` | API listen port. Must be a number from 1 to 65535. |
| `BACKEND_PORT` | `8080` | Host port published by Docker Compose. |
| `FRONTEND_PORT` | `3000` | Host port published by Docker Compose. |
| `CORS_ALLOWED_ORIGIN` | `*` | Allowed browser origin. |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, or `error`. Logs are JSON. |
| `VITE_API_BASE_URL` | empty | Optional absolute API origin. Leave it empty when Vite or Nginx is proxying `/api`. |

## Backend

A request passes through four middlewares, outside in: request ID, access log, panic recovery, CORS. `/health` is not written to the access log. A panic is logged with the stack and the request ID. Every response echoes `X-Request-ID`.

`POST /api/v1/evaluate` then does this:

1. Reject anything that is not `POST`, not JSON, larger than 4096 bytes, or not a single JSON object.
2. Build a domain `Expression`. Empty text is rejected. Text longer than 1000 characters is rejected.
3. Parse `angleMode`. An omitted value is `RAD`. Anything other than `DEG` or `RAD` is rejected.
4. Hand the expression to the engine through the `Evaluator` port.

The engine is `Lexer -> Pratt parser -> AST -> Evaluator`.

- The lexer allows a fixed ASCII set. A comma between digits is a decimal point (`3,14` becomes `3.14`), except inside `nthroot`, where the comma separates the two arguments.
- The parser enforces a token limit of 500 and a nesting depth of 64.
- The evaluator walks the tree. Functions come from an allowlist. There is no `eval`.

Domain failures become `422` with a code: `DIVISION_BY_ZERO`, `DOMAIN_ERROR`, `TRIG_SINGULARITY`, or `OVERFLOW`. Bad input becomes `400`.

## Frontend

The screen is one page. The folders follow atomic design for the UI, and the HTTP call stays outside those folders.

```text
frontend/src/
  app/Calculator.tsx                 the page
  api/service/calculatorApi.ts       POST /api/v1/evaluate
  hooks/useCalculator.ts             expression, preview, history, memory, keyboard
  components/atoms/Button/           one keypad key
  components/molecules/AngleToggle/  DEG / RAD
  components/organisms/Display/
  components/organisms/Keypad/
  components/organisms/HistoryPanel/
```

`calculatorApi.ts` has one job: send the expression and turn a failure into `CalculatorApiError`. It aborts the previous request, and it gives up after 10 seconds. `useCalculator` owns the screen state. The organisms only render what the hook gives them.

### What the screen does

- A finished expression is sent about 100 ms after typing stops. You do not have to press `=`. An unfinished expression (`6+`, `3^`, a lone `!`) is not sent.
- The typed text stays on the lower line in white while you are still writing. After a successful operation, that text moves up in gray and the result appears below as `= N`. A plain number stays as one line.
- Missing `)` characters are added on the request. Pressing `=` also writes them into the input. An extra `)` stays an error.
- Factorial and percent are postfix (`5!`, `50%`). A leading `!` or `%` is moved after the value, and a yellow warning explains the change. `!10` becomes `10!`.
- `DEG` / `RAD` is hidden until Scientific is open, or until the expression contains a trig call. Closing Scientific keeps the last mode.
- The keypad wraps a function around the current value (`9` then square root becomes `sqrt(9)`). A digit after a finished percent or a closing parenthesis starts a new entry. Memory recall inserts `*` when the expression already ends with a value.
- History keeps the latest successful operation. Extending that same expression replaces the latest line instead of adding another one. The DEG/RAD mark appears only on entries made while Scientific is open. History is not saved on disk.
- `M+` and `M-` use the current result and do not add a history line.

### Use the calculator

Open `http://localhost:5173` when you run it locally, or `http://localhost:3000` with Docker Compose.

Type in the display or use the keypad. A finished expression is evaluated on its own. `=` and Enter do the same thing. Esc clears the screen. Backspace deletes the last character.

The basic keypad is always visible. Scientific opens the extra functions and the DEG/RAD switch. Closing Scientific keeps the last mode. The mode mark stays hidden for ordinary arithmetic. It appears on the display when Scientific is open or when the expression uses a trig function. In History it appears only for entries made while Scientific was open.

Click a history entry to put that expression back. Clear removes the list. The list is kept in memory only.

`M+` adds the current result to memory. `M-` subtracts it. `MR` inserts the stored value. `MC` clears memory. `MR` is disabled until memory holds a value.

`AC` clears the current expression. `DEL` deletes the last character. `+/−` changes the sign.

## API

### `GET /health`

```bash
curl http://localhost:8080/health
```

```json
{ "status": "ok" }
```

### `POST /api/v1/evaluate`

```bash
curl -X POST http://localhost:8080/api/v1/evaluate \
  -H "Content-Type: application/json" \
  -d '{"expression": "sin(30) + sqrt(25) * 2", "angleMode": "DEG"}'
```

```json
{
  "expression": "sin(30) + sqrt(25) * 2",
  "result": 10.5,
  "angleMode": "DEG"
}
```

`angleMode` may be omitted. The default is `RAD`.

A math error:

```bash
curl -X POST http://localhost:8080/api/v1/evaluate \
  -H "Content-Type: application/json" \
  -d '{"expression": "10 / 0", "angleMode": "RAD"}'
```

```json
{
  "error": {
    "code": "DIVISION_BY_ZERO",
    "message": "division by zero",
    "position": 3
  }
}
```

| Status | When |
| --- | --- |
| 200 | A finite result. |
| 400 | Bad JSON, unknown fields, empty expression, bad `angleMode`, syntax error, unknown name, wrong arity, or a limit. |
| 405 | Not `POST`. |
| 413 | Body larger than 4096 bytes. |
| 415 | `Content-Type` is present and is not `application/json`. |
| 422 | `DIVISION_BY_ZERO`, `DOMAIN_ERROR`, `TRIG_SINGULARITY`, or `OVERFLOW`. |
| 500 | Anything else. |

### Bruno

The `bruno/` folder is a [Bruno](https://www.usebruno.com/) collection for the same API calls. It does not start the server. Start the API first, on port 8080.

1. Install Bruno.
2. Open the collection: **Open Collection** and choose the `bruno/` folder.
3. Select the **local** environment. It sets `baseUrl` to `http://localhost:8080`.
4. Run one request, a folder, or the whole collection.

The folders are:

- `health`: `GET /health`.
- `evaluate-success`: expressions that return 200, including precedence, powers, factorial, percent, and DEG/RAD.
- `evaluate-errors`: empty input, implicit multiplication, a bad angle mode, an unknown function, division by zero, domain errors, tangent, overflow, the wrong method, and a non-JSON content type.

Each request carries its own assertions for the status and the result or error code. A failed assertion means that response does not match the collection.

## Math rules

Precedence, from lowest to highest:

- `+` and `-`, left-associative
- `*` and `/`, left-associative
- unary `+` and `-`, right-associative, and lower than `^`, so `-2^2 = -4` and `2^-3 = 0.125`
- `^`, right-associative, so `2^3^2 = 512`
- postfix `!` and `%`, so `-3! = -6` and `2^3! = 64`

There is no implicit multiplication. `2pi` and `2(3)` are errors. Write `2*pi` and `2*(3)`. That keeps `2e3` as scientific notation.

`%` after a value divides by 100: `50% = 0.5` and `200 * 15% = 30`. When `%` is the direct right side of `+` or `-`, it is that percent of the other side: `100 + 50% = 150` and `100 - 10% = 90`. `100 + 50% * 2` is `101`, because `*` binds first.

`0^0 = 1`. `0` to a negative power is division by zero. A negative base with a non-integer exponent is a domain error.

`sqrt` requires a non-negative argument. `cbrt` accepts any real. `nthroot(x, n)` rejects `n = 0`, and it accepts a negative `x` only when `n` is an odd integer.

`log`, `ln`, and `log2` require a positive argument. `asin` and `acos` require an argument in `[-1, 1]`. `tan` of an odd multiple of `90°` or `pi/2`, within `1e-12`, is `TRIG_SINGULARITY`.

`sin`, `cos`, and `tan` use the requested angle mode. If that call's argument contains `pi` or `tau`, that call is evaluated in radians even when the mode is `DEG`. `sin(pi/2)` in `DEG` is `1`. `sin(30)` in `DEG` is `0.5`. `asin`, `acos`, and `atan` are not switched, because their input is not an angle.

Factorial accepts integers from `0` through `170`. `171!` overflows `float64`.

Results are `float64`. A trig result whose absolute value is below `1e-12` is snapped to `0`. A small non-trig value such as `1e-15` is kept. `-0` is returned as `0`. `NaN` and infinities are never a `200`.

## Tests

Backend, from `backend/`:

```bash
gofmt -l .
go vet ./...
go test -v -cover ./...
```

`go test ./...` includes the Gherkin scenarios in `backend/features/calculator.feature`. On Linux or macOS you can add `-race`. CI does that. This Windows environment has CGO disabled, so `-race` is not available locally.

Frontend, from `frontend/`:

```bash
npm run lint
npm run typecheck
npm run test
npm run test:coverage
npm run test:e2e
npm run build
```

`npm run test` is Vitest. It covers the API client, the formatting helpers, each atom, molecule, and organism, and the calculator page with a mocked API.

`npm run test:e2e` is Playwright in Chromium. It clicks the real page and checks the real API. The first time, install the browser:

```bash
npx playwright install chromium
```

The command starts the API and Vite when they are down, and reuses them when they are already running.

CI on push and pull request runs `gofmt`, `go vet`, `go test -race`, the frontend lint, typecheck, unit tests, and production build, then `docker compose build`.

## Prompts

The calculator was built in Cursor with the Grok 4.7 model. ChatGPT was used only to shape the wording of the prompts. It did not design the calculator and it did not write the application code.

These prompts are not a claim that the finished calculator was known on the first day. The first five build only what can be stated before anyone uses the program. Two later prompts exist because use found rules and screen behavior that the first contract did not lock.

A sentence in a prompt is not a contract. A rule is locked only when an executable test fails if the rule is broken. Folders do not do that. Folders make a change easier to put in the right place. A wrong result fails only when a scenario or a unit test expects the other result.

The same order is used for the API and for the screen. Acceptance scenarios come first. The folder shape is chosen by the human and handed to the model. The code follows. Unit tests come after, for branches the acceptance file does not list one by one. Then the program is run. If use shows that a scenario was incomplete or that the screen is hard to use, the test is changed first and the code second.

### Backend

**1. The first contract**

```text
Read the Sezzle assignment and restate the goal before writing code.

The product is a scientific calculator. The React screen will send an expression to a Go REST API. The API is the only place that evaluates math.

I am writing the acceptance scenarios. Do not invent an expected result. Do not add a rule that is not in the list below. If a behavior is not listed, leave it unspecified. Do not guess it.

Write backend/features/calculator.feature first, and make these the only examples:

Success, each with status 200:
- 2 + 3 * 4 - 6 / 2 = 11
- (2 + 3) * (4 - 1) = 15
- -2 ^ 2 = -4
- (-2) ^ 2 = 4
- 2 ^ 3 ^ 2 = 512
- 2 ^ -3 = 0.125
- 50% + 200 * 15% = 30.5
- 5! / 10 = 12
- sqrt(25) + cbrt(-8) = 3
- nthroot(81, 4) = 3
- nthroot(-32, 5) = -2
- log(1000) + ln(e) + log2(16) = 8
- abs(-42.5) = 42.5
- tau / pi = 2
- sin(30) + sqrt(25) * 2 in DEG = 10.5
- cos(90) in DEG = 0
- asin(0.5) in DEG = 30
- cos(pi) in RAD = -1
- tan(pi / 4) in RAD = 1
- 1.5e-3 * 2e3 = 3
- GET /health returns 200 and status "ok"

Failures:
- empty expression: 400 INVALID_REQUEST
- 2pi, and 1 + * 2: 400 SYNTAX_ERROR
- exec(1): 400 UNKNOWN_FUNCTION
- foo + 1: 400 UNKNOWN_IDENTIFIER
- nthroot(8): 400 INVALID_ARITY
- 10 / 0, and 0 ^ -2: 422 DIVISION_BY_ZERO
- sqrt(-9), log(0), asin(1.5), (-1)!: 422 DOMAIN_ERROR
- tan(90) in DEG, and tan(pi / 2) in RAD: 422 TRIG_SINGULARITY
- 171!, and exp(1000): 422 OVERFLOW

50% + 200 * 15% = 30.5 is the percent case this file locks. It does not say what 100 + 50% means. Leave that for later, when a person decides it.

Do not write production code in this step. After the feature file exists, do not change an example to make a future implementation pass.
```

**2. The chosen backend structure**

```text
The feature file is the contract for this phase. Do not write the calculator yet.

The folder shape below is already chosen. Do not propose a different one. Explain, for each folder, what it may import and what it must not import. Then stop.

- cmd/api: composition root. Config, logger, engine, routes, start and shutdown. No math.
- cmd/api/route: the route table and the middleware order.
- internal/domain: Expression, AngleMode, and domain errors. No net/http.
- internal/ports: the Evaluator interface. The handler depends on this interface.
- internal/service/engine: lexer, Pratt parser, AST, evaluator. The only package that calculates.
- internal/handler: one JSON object in, a call to the port, domain errors mapped to HTTP.
- internal/respond: the JSON success body and the error envelope.
- internal/middleware: request ID, access log, panic recovery, CORS. One job each.
- internal/environment: PORT, CORS origin, log level.
- features: Godog runs the feature file against the router in memory.

Also require: the standard library at runtime, JSON logs, a numeric port check, request timeouts, and a 4096 byte body limit. Godog is allowed only in features.

Reject a design where domain imports HTTP, or where the handler calls the lexer. A wrong folder does not fail a test by itself. The feature file fails a wrong result. Say that when you explain the folders.
```

**3. Implement the first contract**

```text
Implement the API from the feature file and the folders above. Do not add a math rule that the feature file does not contain.

- Keep a scenario red until the behavior is real. Do not edit an expected value to turn it green.
- Stay inside the folders. If you need a library, stop and name it, what it does, and why the standard library is not enough.
- Do not return 200 for NaN or an infinity.
- After each slice, run gofmt, go vet, and go test ./features. Fix that failure before the next slice.
- If the code and a scenario disagree, the scenario wins. Say so before changing code.
```

**4. Unit tests for the branches**

```text
The feature file stays the acceptance suite. Add unit tests for branches it does not list one by one. A unit test is not a second copy of a scenario, and it is not a new product rule unless prompt 6 says to promote it.

Cover:
- Lexer tokens for the expressions already in the feature file.
- Parser precedence for those same expressions, plus unknown names and bad arity.
- Evaluator results for the feature examples, and every error code those examples use.
- Handler status codes, the error envelope, unknown JSON fields, and a body over 4096 bytes.
- Middleware: the request ID is echoed, /health is not access-logged, a panic returns 500 and is logged with a stack.

Run go test -cover ./.... Report coverage per package. Do not add a test that cannot fail when the behavior changes. Do not lower a feature example to raise a coverage number.

If you want a case such as 100 + 50% = 150, stop. That case is not in the feature file. Ask before encoding it.
```

**5. Run the API against the feature file**

```text
Start the API with go run ./cmd/api. Confirm GET /health.

Run the Bruno requests that correspond to examples in backend/features/calculator.feature. Compare status, error code, and numeric result with that file.

If Bruno and the feature file disagree, the server or the collection is wrong. Do not change the feature file in this step. Fix the server, or fix a Bruno request that does not match the feature file.

Do not treat a passing unit test as proof of a rule the feature file does not contain.
```

**6. Correct a scenario when use shows it is incomplete**

```text
The API is running and the feature file passes. Use found rules that the feature file does not lock. A person has now decided these results:

- 100 + 50% = 150
- 100 - 10% = 90
- 200 * 15% stays 30, and 50% stays 0.5
- 100 + 50% * 2 = 101, because * binds first
- sin(pi/2) in DEG = 1, because that call's argument contains pi
- sin(30) in DEG stays 0.5, including beside a pi call: sin(pi/2)+sin(30) in DEG = 1.5
- 3,14 is the number 3.14, except inside nthroot, where the comma separates arguments

This is a change to the contract, not a way to make the current code pass.

Do this in order:
1. Add the failing example to the feature file, or to a unit test if it is a branch of a rule the feature file already states. Write the new expected result. Watch it fail.
2. Then change the lexer or the evaluator until that test passes.
3. Say which old example, if any, changed meaning. 50% + 200 * 15% = 30.5 must still pass.

Do not edit an expected value whose product meaning did not change. Do not leave the new rule only in prose.
```

### Frontend

The screen follows the same order. The first contract is the four browser journeys and the page behaviors that can be stated before anyone has used a polished calculator. The layout and the editing rules found by using the screen come in prompt 6, after a failing test.

**1. The first screen contract**

```text
The API contract already exists. The screen displays and edits an expression, then calls POST /api/v1/evaluate. Do not evaluate math in JavaScript.

Write the acceptance scenarios first. The browser contract is only these four Playwright tests in frontend/e2e/calculator.spec.ts:

- Keypad 6, +, 5 shows = 11 and one history entry for 6+5.
- Scientific, then sin(30), shows = 0.5 and the DEG indicator.
- 5, ÷, 0 shows "Cannot divide by zero" and leaves 5/0 in the field.
- 6, + does not call /api/v1/evaluate.

Also name these use cases, without pretending they are Playwright tests yet:
- History can be clicked to reuse an entry, and it can be cleared.
- MC, MR, M+, and M- exist.
- DEG and RAD can be switched while Scientific is open, and the chosen mode is sent to the API.

Do not specify, in this step, the gray result line, the factorial warning, the history badge rule, or the absence of an "Evaluating..." label. Those are not known until the screen is used.

Do not write the components in this step.
```

**2. The chosen frontend structure**

```text
The four Playwright tests are the browser contract. Do not build the screen yet.

The folders below are already chosen. Explain what each one may do, and what it must not do. Then stop.

- src/app: the page. It connects the sections to the hook. No fetch.
- src/api/service: evaluateExpression only. Timeout, abort, JSON, and a typed error. No React.
- src/hooks/useCalculator.ts: expression, history, memory, keyboard, and the call to the API service. It does not render.
- src/components/atoms/Button: one keypad key.
- src/components/molecules/AngleToggle: DEG and RAD.
- src/components/organisms/Display, Keypad, HistoryPanel: one section each, with its test in the same folder.
- src/utils/format.ts: how a result is shown and where a key is inserted. No arithmetic result of an expression.
- e2e: the four Playwright tests. Not a copy of every unit test.

Reject a fetch call inside a component, and reject any path that computes the math in the browser. A wrong folder does not fail Playwright. A wrong result does.
```

**3. Implement the first screen contract**

```text
Build the screen so the four Playwright tests can pass, inside the folders above.

- A failing Playwright test means the screen is wrong. Do not change the test to match a convenient screen.
- TypeScript strict mode stays on, including noUncheckedIndexedAccess. npm run typecheck must pass.
- Do not add a library for something the platform already does. If one is required, stop and name it.
- Run the Playwright test that the slice is meant to satisfy before starting the next slice.
- Do not implement the later UX rules from prompt 6 while doing this step.
```

**4. Unit tests beside the code**

```text
Add Vitest tests next to the code. They are not a second copy of the four Playwright tests.

Cover:
- calculatorApi: success, timeout, network failure, invalid JSON, and a non-finite result.
- Button, AngleToggle, Display, Keypad, and HistoryPanel.
- The page, with fetch mocked, for history reuse, memory, and the angle mode sent to the API.

Run npm run test. A test must be able to fail when the behavior changes. Do not assert a private helper. Do not delete a Playwright assertion to make this suite easier.

If a unit test needs a screen rule that prompt 1 left unspecified, stop and use prompt 6.
```

**5. Run the screen against the four journeys**

```text
Start the API and Vite. Open http://localhost:5173.

Click through the four Playwright journeys by hand. Then run npm run test:e2e. Those four tests must pass against the running API.

If the page and one of those four tests disagree, the page is wrong. Do not edit the test to describe the bug.

Write down what feels wrong while you use the page. Do not fix it in this step. That list is the input to prompt 6.
```

**6. Correct the screen after using it**

```text
Using the page produced a list of behaviors that prompt 1 did not specify. A person has now decided these are required:

- A finished expression is sent about 100 ms after typing stops. 6+ , 3^ , and a lone ! are not sent.
- The typed text stays on the lower line in white while it is unfinished. After a successful operation it moves up in gray, and the result is shown below as = N. A plain number stays one line. The display size does not jump.
- Missing ) characters are closed on the request. Equals also writes them into the field. An extra ) stays an error.
- !10 is rewritten to 10! after the user pauses, with a yellow warning. 5! is unchanged.
- There is no "Evaluating..." label when equals is pressed.
- The DEG/RAD mark on the display is shown while Scientific is open, or while the expression contains a trig call. In history, that mark is shown only on entries recorded while Scientific was open.
- A function key wraps the current value: 9 then square root becomes sqrt(9).
- Memory recall inserts * when the expression already ends with a value. M+ and M- do not add a history line.

For each item, in order:
1. Add a failing Vitest test, or a fifth Playwright test only if the check needs the real browser and the real API. Watch it fail.
2. Then change the screen until that test passes.
3. Keep the original four Playwright tests green.

Do not put all of these into Playwright. Four journeys are enough for the browser. The rest belong next to the component they change.
```
