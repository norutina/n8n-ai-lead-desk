// The same person within 24 hours is a repeat, not a new lead
const lead = $('Check and normalize').first().json;
const last = $input.first().json;
const DAY = 24 * 60 * 60 * 1000;
const isRepeat = Boolean(last.lead_id) && last.status !== 'done' &&
  Date.now() - new Date(last.createdAt).getTime() < DAY;

const id = 'L' + Date.now().toString(36).toUpperCase();
return [{ json: {
  ...lead,
  is_repeat: isRepeat,
  lead_id: isRepeat ? last.lead_id : id,
  token: isRepeat ? last.token : $('Create secret key').first().json.token,
  repeats: isRepeat ? Number(last.repeats || 0) + 1 : 0,
  full_message: isRepeat ? `${last.message}\n+ ${lead.message}`.slice(0, 4000) : lead.message,
} }];
