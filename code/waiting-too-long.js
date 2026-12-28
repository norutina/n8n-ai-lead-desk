// Leaves only the leads nobody has taken for longer than the limit
const cfg = $('Reminder settings').first().json;
const limit = Number(cfg.remind_after_minutes) * 60 * 1000;
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

return $input.all()
  .filter(({ json: l }) => l.lead_id && Date.now() - new Date(l.createdAt).getTime() > limit)
  .map(({ json: l }) => {
    const minutes = Math.round((Date.now() - new Date(l.createdAt).getTime()) / 60000);
    return { json: {
      lead_id: l.lead_id,
      tg_text: `⏰ <b>Заявка ждёт ответа ${minutes} мин.</b>\n${esc(l.name)}: <code>${esc(l.contact)}</code>\n${esc(l.summary)}`,
      take_url: `${cfg.public_url}/webhook/lead-taken?id=${l.lead_id}&key=${l.token}`,
    } };
  });
