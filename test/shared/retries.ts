const RETRYABLE_FAILURE =
  /Test timeout of \d+ms exceeded|worker process exited unexpectedly|Target crashed/;

export const ciRetries = process.env.CI
  ? [{ count: 2, condition: RETRYABLE_FAILURE }]
  : 0;
