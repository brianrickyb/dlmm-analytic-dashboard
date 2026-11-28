// `Buffer` is a Node.js global, not available in the browser without a polyfill.
// Transaction.from() accepts a Uint8Array just as well, so decode base64 without it.
export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
