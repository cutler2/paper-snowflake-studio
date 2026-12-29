// A stand-in for Anthropic: the streams it would send. No test reaches the real one, and no key here is real.
export const API = 'https://api.anthropic.com/v1/messages';
export const KEY = 'sk-ant-made-up-0123456789';

/** One event of a stream, as it is on the wire. */
const event = (data) => `event: ${data.type}\ndata: ${JSON.stringify(data)}\n\n`;

/** The stream for an answer: thinking first, a ping, an event of a kind nobody knows yet, and the text in pieces. */
export function streamOf(answer, { stop = 'end_turn', end = true } = {}) {
  const text = typeof answer === 'string' ? answer : JSON.stringify(answer);
  const delta = (index, fields) => event({ type: 'content_block_delta', index, delta: fields });
  return [
    event({ type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', content: [], stop_reason: null, usage: { input_tokens: 2100, output_tokens: 1 } } }),
    event({ type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } }),
    event({ type: 'ping' }),
    delta(0, { type: 'signature_delta', signature: 'abc' }),
    event({ type: 'content_block_stop', index: 0 }),
    event({ type: 'something_new', text: 'not a part of the answer' }),
    event({ type: 'content_block_start', index: 1, content_block: { type: 'text', text: '' } }),
    ...(text.match(/[^]{1,200}/g) ?? []).map((part) => delta(1, { type: 'text_delta', text: part })),
    event({ type: 'content_block_stop', index: 1 }),
    event({ type: 'message_delta', delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 3900 } }),
    ...(end ? [event({ type: 'message_stop' })] : []),
  ].join('');
}

/** An error as the API writes it. The message must never be seen, so it is a mark to look for. */
export const MARK = 'RAW-ERROR-TEXT';
export const errorOf = (type, code) => ({ type: 'error', error: { type, message: `${MARK} ${KEY}`, ...(code && { details: { error_code: code } }) }, request_id: 'req_1' });
export const errorEvent = (type) => event(errorOf(type));
