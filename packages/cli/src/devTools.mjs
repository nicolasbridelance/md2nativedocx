/**
 * The least of the DevTools protocol that printing a page needs (`browserPrint.mjs`): JSON messages over a
 * WebSocket to a browser on this machine. Written here because Node has a WebSocket of its own only since
 * version 22, and the project adds no dependency for forty lines (AGENTS.md rule 6).
 */

import { randomBytes } from 'node:crypto';
import { connect } from 'node:net';

const TEXT = 1;
const CONTINUATION = 0;

/**
 * One message from us as a WebSocket frame, masked as the protocol asks of a client.
 * @param {string} text
 */
export function encodeFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const mask = randomBytes(4);
  let head;
  if (payload.length < 126) head = Buffer.from([0x80 | TEXT, 0x80 | payload.length]);
  else if (payload.length < 65536) {
    head = Buffer.from([0x80 | TEXT, 0x80 | 126, 0, 0]);
    head.writeUInt16BE(payload.length, 2);
  } else {
    head = Buffer.from([0x80 | TEXT, 0x80 | 127, 0, 0, 0, 0, 0, 0, 0, 0]);
    head.writeBigUInt64BE(BigInt(payload.length), 2);
  }
  for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
  return Buffer.concat([head, mask, payload]);
}

/**
 * Reads the browser's frames out of the bytes as they come, and gives each whole text message to `onMessage`. The
 * pieces are joined once a frame is whole: a PDF comes as one message of several megabytes.
 * @param {(text: string) => void} onMessage
 * @returns {(chunk: Buffer) => void}
 */
export function frameReader(onMessage) {
  /** @type {Buffer[]} */
  let pending = [];
  let size = 0;
  let needed = 2;
  /** @type {Buffer[]} */
  let message = [];
  return (chunk) => {
    pending.push(chunk);
    size += chunk.length;
    while (size >= needed) {
      const bytes = pending.length === 1 ? pending[0] : Buffer.concat(pending);
      pending = [bytes];
      const short = bytes[1] & 0x7f; // a server's frames are not masked
      const head = short === 127 ? 10 : short === 126 ? 4 : 2;
      if (size < head) {
        needed = head;
        return;
      }
      const length = short === 127 ? Number(bytes.readBigUInt64BE(2)) : short === 126 ? bytes.readUInt16BE(2) : short;
      if (size < head + length) {
        needed = head + length;
        return;
      }
      const opcode = bytes[0] & 0x0f;
      if (opcode === TEXT || opcode === CONTINUATION) {
        message.push(bytes.subarray(head, head + length));
        if (bytes[0] & 0x80) {
          onMessage(Buffer.concat(message).toString('utf8'));
          message = [];
        }
      }
      pending = [bytes.subarray(head + length)];
      size -= head + length;
      needed = 2;
    }
  };
}

/**
 * @typedef {object} DevTools
 * @property {(method: string, params?: Record<string, unknown>, sessionId?: string) => Promise<any>} send
 * @property {(event: string) => Promise<any>} once The next event of that name.
 * @property {Promise<void>} closed When the browser has ended the connection.
 * @property {() => void} end
 */

/**
 * @param {{ port: number, path: string }} address From the browser's `DevToolsActivePort` file.
 * @returns {Promise<DevTools>}
 */
export function connectDevTools({ port, path }) {
  return new Promise((resolve, reject) => {
    const socket = connect(port, '127.0.0.1');
    /** @type {Map<number, { resolve: (value: any) => void, reject: (err: Error) => void }>} */
    const waiting = new Map();
    /** @type {Map<string, (params: any) => void>} */
    const listeners = new Map();
    let lastId = 0;
    let gone = false;
    const read = frameReader((text) => {
      const message = JSON.parse(text);
      if (message.id === undefined) {
        listeners.get(message.method)?.(message.params);
        listeners.delete(message.method);
        return;
      }
      const request = waiting.get(message.id);
      waiting.delete(message.id);
      if (message.error) request?.reject(new Error(message.error.message));
      else request?.resolve(message.result);
    });

    const closed = new Promise((done) => socket.once('close', () => done(undefined)));
    socket.once('close', () => {
      gone = true;
      const err = new Error('the browser closed the connection');
      for (const request of waiting.values()) request.reject(err);
      waiting.clear();
      reject(err);
    });
    socket.on('error', reject); // 'close' follows and settles what is waiting

    socket.write(
      `GET ${path} HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
        `Sec-WebSocket-Key: ${randomBytes(16).toString('base64')}\r\nSec-WebSocket-Version: 13\r\n\r\n`,
    );
    let greeting = Buffer.alloc(0);
    const greet = (/** @type {Buffer} */ chunk) => {
      greeting = Buffer.concat([greeting, chunk]);
      const end = greeting.indexOf('\r\n\r\n');
      if (end < 0) return;
      socket.off('data', greet);
      if (!greeting.toString('latin1').startsWith('HTTP/1.1 101')) {
        socket.destroy(new Error('the browser refused the connection'));
        return;
      }
      socket.on('data', read);
      read(greeting.subarray(end + 4));
      resolve({
        send: (method, params = {}, sessionId) =>
          new Promise((done, fail) => {
            if (gone) {
              fail(new Error('the browser closed the connection'));
              return;
            }
            lastId += 1;
            waiting.set(lastId, { resolve: done, reject: fail });
            socket.write(encodeFrame(JSON.stringify({ id: lastId, method, params, ...(sessionId ? { sessionId } : {}) })));
          }),
        once: (event) => new Promise((done) => listeners.set(event, done)),
        closed,
        end: () => socket.destroy(),
      });
    };
    socket.on('data', greet);
  });
}
