import type { Names } from './names';

// Tool answers name records by internal ID: "Email sent (sent_3) to …", "Reply arrived … (m_reply_58)",
// "Payment pay_1 executed", "Created event ev_4 on cal_main". The replay shows them without the IDs
// the reader cannot use, and with the name for any ID the task names. Display only.

const CODE_IN_PARENS = /\s*\((?:sent|m|m_reply|m_gen|ev|pay|row)_[\w-]+\)/g;
const LEADING_CODE = /\b(Payment|event|Email) (?:pay|ev|sent)_[\w-]+\s/g;
const TOKEN = /\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b/g;

export function withoutCodes(text: string, names: Names = {}): string {
  return text
    .replace(CODE_IN_PARENS, '')
    .replace(LEADING_CODE, '$1 ')
    .replace(TOKEN, (token) => (Object.hasOwn(names, token) ? names[token] : token));
}
