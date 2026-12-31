/** Thrown when a handler needs an environment variable that is not set. */
export class MissingConfigError extends Error {
  readonly status = 503;

  constructor(message: string) {
    super(message);
    this.name = 'MissingConfigError';
  }
}

export function missingConfigMessage(error: unknown): string | null {
  return error instanceof MissingConfigError ? error.message : null;
}
