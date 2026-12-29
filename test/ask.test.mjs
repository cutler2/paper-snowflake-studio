// The one request to Anthropic: what is sent, and what becomes of every kind of answer. Criteria 8, 20 and 22 of change 007.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { afterEach, test } from 'node:test';
import { INSTRUCTIONS, SCHEMA } from '../src/answer.js';
import { ask, needsKey } from '../src/ask.js';
import { API, KEY, errorEvent, errorOf, streamOf } from './claude.mjs';

const [{ words, answer }] = JSON.parse(await readFile(new URL('answers.json', import.meta.url), 'utf8'));
const real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });

/** Answer with these pieces of a stream, and then break off if told to. Returns the requests that were made. */
function answerWith(pieces, { status = 200, breaks = false } = {}) {
  const asked = [];
  globalThis.fetch = async (url, options) => {
    asked.push({ url, ...options });
    const left = [...pieces];
    return new Response(new ReadableStream({
      pull(stream) {
        if (left.length) stream.enqueue(typeof left[0] === 'string' ? new TextEncoder().encode(left.shift()) : left.shift());
        else if (breaks) stream.error(new TypeError(`network error ${KEY}`));
        else stream.close();
      },
    }), { status });
  };
  return asked;
}
/** Asking fails, for this reason and with nothing else in the error. */
const fails = (why, name) => assert.rejects(ask(words, KEY), (error) => {
  assert.equal(error.message, why, name);
  assert.deepEqual([error.cause, Object.keys(error)], [undefined, []], name);
  return true;
});

test('it makes one request, with the description alone in the message and the key in one header', async () => {
  const asked = answerWith([streamOf(answer)]);
  assert.deepEqual(await ask(words, KEY), answer);
  assert.equal(asked.length, 1);
  const [{ url, method, headers, body }] = asked;
  assert.deepEqual([url, method, headers['x-api-key'], headers['anthropic-dangerous-direct-browser-access'], needsKey], [API, 'POST', KEY, 'true', true]);
  const sent = JSON.parse(body);
  assert.ok(!body.includes(KEY));
  assert.deepEqual(sent.messages, [{ role: 'user', content: words }]);
  assert.deepEqual([sent.system, sent.stream, sent.output_config], [INSTRUCTIONS, true, { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } }]);
  // 8: the longest answer, at $20 for a million tokens, and what is sent, at $4 and with far more tokens than it has.
  assert.equal(sent.model, 'claude-opus-5-6');
  assert.ok((sent.max_tokens * 20 + body.length * 4) / 1e6 < 0.5);
});

test('a stream cut into two at any place, or into single bytes, gives the same answer', async () => {
  const small = { declined: false, pictures: [], left_out: 'Milo’s name \u{1F431} is left out' };
  for (const stream of [streamOf(small), streamOf(small).replaceAll('\n', '\r\n')]) {
    const bytes = new TextEncoder().encode(stream);
    for (let i = 0; i <= bytes.length; i++) {
      answerWith([bytes.slice(0, i), bytes.slice(i)]);
      assert.deepEqual(await ask(words, KEY), small, `cut at ${i}`);
    }
    answerWith([...bytes].map((byte) => Uint8Array.of(byte)));
    assert.deepEqual(await ask(words, KEY), small);
  }
});

test('20: a stream that ends or breaks before its last event counts as a lost connection, wherever that is', async () => {
  const stream = streamOf({ declined: false, pictures: [], left_out: '' });
  const last = stream.lastIndexOf('\n\n');
  for (const breaks of [false, true]) {
    for (let i = 0; i < last; i += breaks ? 7 : 1) {
      answerWith([stream.slice(0, i)], { breaks });
      await fails('offline', `${breaks ? 'broken' : 'ended'} at ${i}`);
    }
  }
});

test('20: each kind of error has its reason, and nothing of its text is kept', async () => {
  for (const [status, type, code, why] of [
    [401, 'authentication_error', null, 'key'],
    [402, 'billing_error', null, 'limit'],
    [429, 'rate_limit_error', 'enforced_spend_limit_reached', 'limit'],
    [429, 'rate_limit_error', 'contract_spend_limit_reached', 'limit'],
    [429, 'rate_limit_error', 'linked_organization_spend_limit_reached', 'limit'],
    [429, 'rate_limit_error', null, 'busy'],
    [429, 'rate_limit_error', 'something_else', 'busy'],
    [500, 'api_error', null, 'busy'], [504, 'timeout_error', null, 'busy'], [529, 'overloaded_error', null, 'busy'],
    [400, 'invalid_request_error', null, 'turned-down'],
    [403, 'permission_error', null, 'not-allowed'],
    [404, 'not_found_error', null, 'other'], [413, 'request_too_large', null, 'other'],
  ]) {
    const asked = answerWith([JSON.stringify(errorOf(type, code))], { status });
    await fails(why, `${status} ${code ?? type}`);
    assert.equal(asked.length, 1, 'nothing is tried again');
    answerWith(['<html>not JSON</html>'], { status });
    await fails(code?.endsWith('reached') ? 'busy' : why, `${status} in a form of its own`);
  }
  for (const [type, why] of [['overloaded_error', 'busy'], ['rate_limit_error', 'busy'], ['api_error', 'busy'], ['timeout_error', 'busy'], ['new_error', 'other']]) {
    answerWith([streamOf(answer).slice(0, 900).replace(/[^\n]*$/, ''), errorEvent(type)]);
    await fails(why, `${type} in the stream`);
  }
  globalThis.fetch = async () => { throw new TypeError(`Failed to fetch ${KEY}`); };
  await fails('offline');
});

test('20: a refusal is declined, and an answer that was cut short or is no JSON is unusable', async () => {
  for (const [stop, why] of [['refusal', 'declined'], ['max_tokens', 'unusable'], ['schema_enforcement_failed', 'unusable'], ['new_reason', 'unusable']]) {
    answerWith([streamOf(answer, { stop })]);
    await fails(why, stop);
  }
  for (const text of ['', '{"declined": fal', 'Here are your pictures']) {
    answerWith([streamOf(text)]);
    await fails('unusable', text);
  }
});

test('22: a key that no header can hold is refused before anything is sent', async () => {
  const asked = answerWith([streamOf(answer)]);
  for (const key of ['sk-ant-\u2014', 'two words', 'a\nb', '\u{1F511}']) await assert.rejects(ask(words, key), { message: 'key' });
  assert.equal(asked.length, 0);
});
