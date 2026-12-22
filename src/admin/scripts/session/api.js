// Talks to the server. Errors carry a message that can be shown as it is.

const KEPT = 'Your changes are still here';

/** `reason` is the message without the part about the changes in the form. */
class ApiError extends Error {
  constructor(reason, { advice = '', status } = {}) {
    super(advice ? `${reason} ${advice}` : reason);
    this.reason = reason;
    this.status = status;
  }
}

export async function callApi(method, path, data) {
  const body = data instanceof Blob ? data : JSON.stringify(data || {});
  let response;
  try {
    response = await fetch(`api/${path}`, { method, body: method === 'GET' ? undefined : body });
  } catch {
    throw new ApiError('The server does not answer.', { advice: `${KEPT}, so try again.` });
  }
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(answer.error || 'Something went wrong. Try again.', { status: response.status });
  }
  return answer;
}

export const signedOutError = () =>
  new ApiError('You are signed out, so nothing was saved.', { advice: `${KEPT}.` });
