/** Fallback when a failed request has no readable server message. */
export const CONTACT_SEND_ERROR =
  "Sorry, we couldn't send your message. Please try again or email us directly.";

function readableString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed === '[object Object]') return null;
  return trimmed;
}

/**
 * Turn an API error payload, thrown value, or message into short readable text.
 * Objects without a string or string `message` field use the fallback.
 */
export function readableErrorMessage(
  value: unknown,
  fallback: string = CONTACT_SEND_ERROR,
): string {
  const direct = readableString(value);
  if (direct) return direct;

  if (value instanceof Error) {
    if (value instanceof TypeError) return fallback;
    return readableErrorMessage(value.message, fallback);
  }

  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;

    const errorString = readableString(record.error);
    if (errorString) return errorString;

    if (record.error && typeof record.error === 'object') {
      const nested = readableString((record.error as Record<string, unknown>).message);
      if (nested) return nested;
    }

    const message = readableString(record.message);
    if (message) return message;
  }

  return fallback;
}

/** Read a failed fetch response, including HTML or empty bodies. */
export async function readFailedResponseMessage(
  res: Response,
  fallback: string = CONTACT_SEND_ERROR,
): Promise<string> {
  try {
    const data: unknown = await res.json();
    return readableErrorMessage(data, fallback);
  } catch {
    return fallback;
  }
}
