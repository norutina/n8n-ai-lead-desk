// Runs the Code nodes outside n8n: $() and $input are replaced with simple stand-ins
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const one = (json) => ({ first: () => ({ json }), all: () => [{ json }] });
function run(file, nodes, input = {}) {
  const $ = (name) => one(nodes[name]);
  const $input = Array.isArray(input) ? { all: () => input.map((json) => ({ json })) } : one(input);
  return new Function('$', '$input', read(`code/${file}`))($, $input);
}

const check = (body) => run('check-and-normalize.js', { 'Website lead': { body } })[0].json;
const form = { name: 'Olena', contact: '067 000 01 42', message: 'I need a website for a beauty salon' };

test('the same phone in different formats gives one key', () => {
  const keys = ['067 000 01 42', '+38 (067) 000-01-42', '380670000142'].map((contact) => check({ ...form, contact }).contact_key);
  assert.deepEqual(new Set(keys), new Set(['+380670000142']));
});

test('Telegram names and emails are accepted, random text is not', () => {
  assert.equal(check({ ...form, contact: 'https://t.me/Demo_Client' }).contact_key, '@demo_client');
  assert.equal(check({ ...form, contact: 'Client@Example.com' }).contact_key, 'client@example.com');
  assert.deepEqual(check({ name: '', contact: 'call me', message: '?' }).errors, ['name', 'contact', 'message']);
  assert.equal(check({}).outcome, 'invalid');
});

test('the hidden field catches a spam bot', () => {
  assert.equal(check({ ...form, company_site: 'http://spam.example' }).outcome, 'bot');
});

const lead = { ...check(form), full_message: form.message };
const repeat = (last) => run('new-or-repeat.js', { 'Check and normalize': lead, 'Create secret key': { token: 'new-token' } }, last)[0].json;

test('a second message within 24 hours joins the first lead', () => {
  const last = { lead_id: 'L1', token: 'old-token', message: 'First', status: 'new', repeats: 1, createdAt: new Date(Date.now() - 3600_000).toISOString() };
  const r = repeat(last);
  assert.equal(r.is_repeat, true);
  assert.equal(r.lead_id, 'L1');
  assert.equal(r.token, 'old-token');
  assert.equal(r.repeats, 2);
  assert.equal(r.full_message, `First\n+ ${form.message}`);
  assert.equal(repeat({ ...last, createdAt: new Date(Date.now() - 25 * 3600_000).toISOString() }).is_repeat, false);
  assert.equal(repeat({}).token, 'new-token');
});

const score = (output, over = {}) => run('final-score.js', {
  'New or repeat': { ...lead, lead_id: 'L1', token: 'secret', ...over },
  Settings: { public_url: 'https://n8n.example.com' },
}, { output })[0].json;

test('AI answer is used when it is there', () => {
  const r = score({ intent: 'buy', score: 92, service: 'Bot', budget: '$300', urgency: 'week', summary: 'Booking bot', reply_draft: 'Hello!' });
  assert.equal(r.temperature, 'hot');
  assert.equal(r.scored_by, 'ai');
  assert.equal(r.take_url, 'https://n8n.example.com/webhook/lead-taken?id=L1&key=secret');
});

test('without AI the lead is still scored by rules', () => {
  const r = score(undefined, { message: 'Нужен бот срочно, какая цена?' });
  assert.equal(r.scored_by, 'rules');
  assert.equal(r.temperature, 'hot');
});

test('spam never becomes hot, client text cannot break the message', () => {
  assert.equal(score({ intent: 'spam', score: 100 }).temperature, 'spam');
  assert.equal(score({ intent: 'buy', score: 900 }).score, 100);
  assert.ok(score({ intent: 'buy', score: 80, summary: '<a href="x">win</a>' }).tg_text.includes('&lt;a href='));
});

test('the reminder takes only leads older than the limit', () => {
  const at = (min) => new Date(Date.now() - min * 60_000).toISOString();
  const rows = [{ lead_id: 'OLD', token: 't', createdAt: at(45) }, { lead_id: 'NEW', token: 't', createdAt: at(5) }, {}];
  const out = run('waiting-too-long.js', { 'Reminder settings': { remind_after_minutes: 30, public_url: 'https://n8n.example.com' } }, rows);
  assert.deepEqual(out.map((i) => i.json.lead_id), ['OLD']);
});

test('workflow.json has the same code and no private data', () => {
  const raw = read('workflow.json');
  const code = Object.fromEntries(JSON.parse(raw).nodes.filter((n) => n.type.endsWith('.code')).map((n) => [n.name, n.parameters.jsCode.trim()]));
  assert.deepEqual(code, {
    'Check and normalize': read('code/check-and-normalize.js').trim(),
    'New or repeat': read('code/new-or-repeat.js').trim(),
    'Final score': read('code/final-score.js').trim(),
    'Waiting too long': read('code/waiting-too-long.js').trim(),
  });
  assert.doesNotMatch(raw, /"credentials"|sk-|\b\d{9,10}:[\w-]{35}\b/);
});
