// Joins the AI answer with plain rules. If AI is down, the rules alone still score the lead
const lead = $('New or repeat').first().json;
const cfg = $('Settings').first().json;
const ai = $input.first().json.output;
const text = lead.message.toLowerCase();
const has = (re) => re.test(text);
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

let r;
if (ai && Number.isFinite(Number(ai.score))) {
  r = { ...ai, score: Number(ai.score), scored_by: 'ai' };
} else {
  let score = 35;
  if (has(/срочно|терміново|сегодня|сьогодні|завтра|urgent|asap|today/)) score += 25;
  else if (has(/до конца|до кінця|на этой неделе|цього тижня|в течение|протягом|this month|deadline/)) score += 15;
  if (has(/бюджет|цена|ціна|стоимость|вартість|сколько|скільки|budget|price|\$|грн/)) score += 15;
  if (has(/сайт|бот|автоматиз|интеграц|інтеграц|website|bot|crm/)) score += 10;
  const spam = has(/seo[- ]?продвиж|казино|casino|crypto signals|backlinks/);
  r = { intent: spam ? 'spam' : 'buy', score, service: '', budget: '', urgency: 'unknown',
    summary: lead.message.slice(0, 160), reply_draft: '', scored_by: 'rules' };
}

const score = Math.max(0, Math.min(100, Math.round(r.score)));
let temperature = score >= 70 ? 'hot' : score >= 35 ? 'warm' : 'cold';
if (r.intent === 'spam') temperature = 'spam';

const icon = { hot: '🔥 Горячая заявка', warm: '🙂 Новая заявка', cold: 'Холодная заявка', spam: 'Спам' }[temperature];
const when = { now: 'срочно', week: 'на этой неделе', month: 'в течение месяца' }[r.urgency];
const lines = [
  `<b>${icon} · ${score}/100</b>`,
  `${esc(lead.name)}: <code>${esc(lead.contact)}</code>`,
  '',
  esc(r.summary),
  r.service ? `Услуга: ${esc(r.service)}` : '',
  r.budget ? `Бюджет: ${esc(r.budget)}` : '',
  when ? `Когда: ${when}` : '',
  r.reply_draft ? `\n<b>Черновик ответа:</b>\n<code>${esc(r.reply_draft)}</code>` : '',
  r.scored_by === 'rules' ? '\nAI не ответил, оценка по правилам.' : '',
].filter((l, i) => l || i === 2);

return [{ json: {
  lead_id: lead.lead_id, temperature, score,
  service: String(r.service || ''), budget: String(r.budget || ''), urgency: String(r.urgency || 'unknown'),
  summary: String(r.summary || ''), reply_draft: String(r.reply_draft || ''), scored_by: r.scored_by,
  tg_text: lines.join('\n'),
  take_url: `${cfg.public_url}/webhook/lead-taken?id=${lead.lead_id}&key=${lead.token}`,
} }];
