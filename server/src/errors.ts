// An error whose text can be shown to the designer in the plugin as is.
export class UserFacingError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 401 | 422 | 429 | 500 | 502 | 503 = 500,
    /** Sign-in page link, if a third-party service needs a sign-in to continue */
    readonly authUrl?: string,
  ) {
    super(message);
    this.name = "UserFacingError";
  }
}

/** The service kept answering “too many requests” after the retries */
export class RateLimitError extends Error {
  constructor(readonly service: string) {
    super(`${service} rate limit reached`);
    this.name = "RateLimitError";
  }
}
