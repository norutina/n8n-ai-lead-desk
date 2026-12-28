// Cleans the form data and decides what to do with the request
const body = $('Website lead').first().json.body ?? {};
const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

const name = clean(body.name, 80);
const contact = clean(body.contact ?? body.phone ?? body.email, 120);
const message = clean(body.message, 1500);
const source = clean(body.source, 40) || 'website';

// One person can write as "067 111 22 33" and "+380671112233": bring it to one key
function contactKey(value) {
  if (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(value)) return value.toLowerCase();
  const nick = value.match(/^(?:https?:\/\/)?(?:t\.me\/|@)([a-z0-9_]{4,32})$/i);
  if (nick) return '@' + nick[1].toLowerCase();
  if (!/^[+\d\s().-]+$/.test(value)) return '';
  const digits = value.replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('0')) return '+38' + digits;
  return digits.length >= 9 && digits.length <= 15 ? '+' + digits : '';
}

const key = contactKey(contact);
const errors = [];
if (!name) errors.push('name');
if (!key) errors.push('contact');
if (message.length < 3) errors.push('message');

// "company_site" is a hidden field: people do not see it, spam bots fill it in
let outcome = 'ok';
if (clean(body.company_site, 200)) outcome = 'bot';
else if (errors.length) outcome = 'invalid';

return [{ json: { outcome, errors, name, contact, contact_key: key, message, source } }];
