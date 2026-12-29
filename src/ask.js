// The only file that talks to Anthropic. It sends one description, reads the answer as it streams in, and gives it back as
// plain data. Another way of asking can take its place, with the same two exports.
import { INSTRUCTIONS, SCHEMA } from './answer.js';

/** Whether a person has to bring a key of their own. */
export const needsKey = true;

const API = 'https://api.anthropic.com/v1/messages';
const MOST = 20000; // tokens in an answer. At $20 a million that is 40 cents, which keeps a design under the 50 that the app promises

// Never read from the message of an error, which may change.
const BY_STATUS = { 400: 'turned-down', 401: 'key', 402: 'limit', 403: 'not-allowed' };
const LIMITS_REACHED = ['enforced', 'contract', 'linked_organization'].map((which) => `${which}_spend_limit_reached`);
const IN_STREAM = {
  billing_error: 'limit', authentication_error: 'key', permission_error: 'not-allowed', invalid_request_error: 'turned-down',
  rate_limit_error: 'busy', overloaded_error: 'busy', api_error: 'busy', timeout_error: 'busy',
};

const failed = (why) => new Error(why);

/** Why the API answered with an error. */
async function reasonFor(response) {
  const { error } = await response.json().catch(() => null) ?? {};
  if (error?.type === 'billing_error' || (response.status === 429 && LIMITS_REACHED.includes(error?.details?.error_code))) return 'limit';
  return BY_STATUS[response.status] ?? (response.status === 429 || response.status >= 500 ? 'busy' : 'other');
}

/** The data of each event in a stream. A chunk may end anywhere, also in the middle of a letter. */
async function* eventsIn(body) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = '';
  for (;;) {
    const { done, value } = await reader.read().catch(() => { throw failed('offline'); });
    rest += decoder.decode(value, { stream: !done });
    const lines = rest.split('\n');
    rest = lines.pop();
    for (const line of lines) if (line.startsWith('data:')) yield line.slice(5);
    if (done) return;
  }
}

const parse = (text, why) => {
  try {
    return JSON.parse(text);
  } catch {
    throw failed(why); // and never what the text was
  }
};

/**
 * Ask for pictures of `words`. Gives the answer as it came, for `readAnswer`, or throws an error whose message is only one
 * of these: 'key', 'limit', 'turned-down', 'not-allowed', 'busy', 'offline', 'declined', 'unusable' or 'other'. `onText` gets
 * all of the answer that is there so far, each time there is more.
 */
export async function ask(words, key, signal, onText = () => {}) {
  if (!/^[!-~]+$/.test(key)) throw failed('key'); // no header can hold it
  const response = await fetch(API, {
    method: 'POST',
    signal,
    cache: 'no-store',
    credentials: 'omit',
    headers: {
      'content-type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2026-10-21',
      'anthropic-dangerous-direct-browser-access': 'true', // the key is the person's own, and stays in their browser
    },
    body: JSON.stringify({
      model: 'claude-opus-5-6',
      max_tokens: MOST,
      stream: true,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      system: INSTRUCTIONS,
      messages: [{ role: 'user', content: words }],
    }),
  }).catch(() => { throw failed('offline'); });
  if (!response.ok) throw failed(await reasonFor(response));

  let text = '';
  let stopped = null;
  for await (const data of eventsIn(response.body)) {
    const event = parse(data, 'other');
    if (event.type === 'error') throw failed(IN_STREAM[event.error?.type] ?? 'other');
    if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
      text += event.delta.text;
      onText(text);
    }
    if (event.type === 'message_delta') stopped = event.delta?.stop_reason ?? stopped;
    if (event.type !== 'message_stop') continue;
    if (stopped === 'refusal') throw failed('declined');
    if (stopped !== 'end_turn') throw failed('unusable');
    return parse(text, 'unusable');
  }
  throw failed('offline'); // it broke off
}
