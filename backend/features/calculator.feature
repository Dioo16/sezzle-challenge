Feature: Scientific Calculator REST API
  As an API consumer
  I want to evaluate mathematical expressions via HTTP
  So that calculations are accurate, safe, and return structured errors

  Scenario: Health check reports ok
    When I send a GET request to "/health"
    Then the response status code should be 200
    And the health status should be "ok"

  Scenario Outline: Evaluate valid arithmetic and scientific expressions
    Given the angle mode is "<angleMode>"
    When I evaluate the expression "<expression>"
    Then the response status code should be 200
    And the result should be <expected>

    Examples:
      | expression                     | angleMode | expected |
      | 2 + 3 * 4 - 6 / 2              | RAD       | 11       |
      | (2 + 3) * (4 - 1)              | RAD       | 15       |
      | -2 ^ 2                         | RAD       | -4       |
      | (-2) ^ 2                       | RAD       | 4        |
      | 2 ^ 3 ^ 2                      | RAD       | 512      |
      | 2 ^ -3                         | RAD       | 0.125    |
      | 50% + 200 * 15%                | RAD       | 30.5     |
      | 5! / 10                        | RAD       | 12       |
      | sqrt(25) + cbrt(-8)            | RAD       | 3        |
      | nthroot(81, 4)                 | RAD       | 3        |
      | nthroot(-32, 5)                | RAD       | -2       |
      | log(1000) + ln(e) + log2(16)   | RAD       | 8        |
      | abs(-42.5)                     | RAD       | 42.5     |
      | tau / pi                       | RAD       | 2        |
      | sin(30) + sqrt(25) * 2         | DEG       | 10.5     |
      | cos(90)                        | DEG       | 0        |
      | asin(0.5)                      | DEG       | 30       |
      | cos(pi)                        | RAD       | -1       |
      | tan(pi / 4)                    | RAD       | 1        |
      | 1.5e-3 * 2e3                   | RAD       | 3        |

  Scenario Outline: Reject invalid expressions and mathematical domain violations
    Given the angle mode is "<angleMode>"
    When I evaluate the expression "<expression>"
    Then the response status code should be <status>
    And the error code should be "<errorCode>"

    Examples:
      | expression    | angleMode | status | errorCode           |
      |               | RAD       | 400    | INVALID_REQUEST     |
      | 2pi           | RAD       | 400    | SYNTAX_ERROR        |
      | 1 + * 2       | RAD       | 400    | SYNTAX_ERROR        |
      | exec(1)       | RAD       | 400    | UNKNOWN_FUNCTION    |
      | foo + 1       | RAD       | 400    | UNKNOWN_IDENTIFIER  |
      | nthroot(8)    | RAD       | 400    | INVALID_ARITY       |
      | 10 / 0        | RAD       | 422    | DIVISION_BY_ZERO    |
      | 0 ^ -2        | RAD       | 422    | DIVISION_BY_ZERO    |
      | sqrt(-9)      | RAD       | 422    | DOMAIN_ERROR        |
      | log(0)        | RAD       | 422    | DOMAIN_ERROR        |
      | asin(1.5)     | DEG       | 422    | DOMAIN_ERROR        |
      | (-1)!         | RAD       | 422    | DOMAIN_ERROR        |
      | tan(90)       | DEG       | 422    | TRIG_SINGULARITY    |
      | tan(pi / 2)   | RAD       | 422    | TRIG_SINGULARITY    |
      | 171!          | RAD       | 422    | OVERFLOW            |
      | exp(1000)     | RAD       | 422    | OVERFLOW            |
