import { WOLF } from 'wolf.js';
import axios from 'axios';
import fs from 'fs';

const BACKEND = process.env.BACKEND_INTERNAL_URL || 'http://localhost:8001';
const api = axios.create({ baseURL: BACKEND, timeout: 60000 });

let TRIGGERS = ['q', 'em', 'emmie'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const haveEnvCreds = () => !!(process.env.WOLF_EMAIL && process.env.WOLF_PASSWORD);

function ensureConfigFromEnv() {
  // When hosted externally (Railway/Render/VPS), build the wolf.js config from env vars.
  if (!haveEnvCreds()) return;
  const yaml = `keyword: ${process.env.BOT_KEYWORD || 'q'}
framework:
  developer: ${process.env.WOLF_DEVELOPER_ID || 'null'}
  language: en
  login:
    email: ${process.env.WOLF_EMAIL}
    password: ${process.env.WOLF_PASSWORD}
    onlineState: ${process.env.WOLF_ONLINE_STATE || 1}
    apiKey: null
    token: null
  command:
    ignore:
      official: true
      unofficial: true
      self: true
  message:
    ignore:
      self: true
  subscriptions:
    messages:
      channel:
        enabled: true
        tipping: false
      private:
        enabled: true
        tipping: false
`;
  fs.mkdirSync('./config', { recursive: true });
  fs.writeFileSync('./config/default.yaml', yaml);
}

async function log(level, message) {
  try { await api.post('/api/bot/log', { level, message }); } catch (_) {}
  console.log(`[${level}] ${message}`);
}

async function loadTriggers() {
  try {
    const { data } = await api.get('/api/config');
    if (Array.isArray(data.triggers) && data.triggers.length) {
      TRIGGERS = data.triggers.map((t) => String(t).toLowerCase());
    }
  } catch (_) {}
}

async function waitUntilReady() {
  let announced = false;
  while (true) {
    try {
      const { data } = await api.get('/api/bot/ready');
      if (data && data.ready) return;
      if (!announced) {
        await log('info', 'Emmie is standing by — add your WOLF email & password in Settings to bring her online.');
        announced = true;
      }
    } catch (_) { /* backend not up yet */ }
    await sleep(15000);
  }
}

function matchTrigger(body) {
  const low = (body || '').trim().toLowerCase();
  return TRIGGERS.some((t) => low === t || low.startsWith(t + ' '));
}

async function main() {
  await log('info', 'Emmie service booted. Checking configuration…');
  ensureConfigFromEnv();
  if (!haveEnvCreds()) await waitUntilReady();
  await loadTriggers();

  const client = new WOLF();

  async function safeNickname(userId) {
    try {
      const user = await client.user.fetch(userId);
      return user?.nickname || `user-${userId}`;
    } catch (_) {
      return `user-${userId}`;
    }
  }

  async function handle(message, isGroup) {
    try {
      const body = message.body || '';
      if (!body) return;
      if (isGroup && !matchTrigger(body)) return;

      const userId = message.sourceUserId;
      const channelId = isGroup ? message.targetChannelId : `dm-${userId}`;
      const nickname = await safeNickname(userId);

      const { data } = await api.post('/api/bot/command', {
        user_id: String(userId), nickname, channel_id: String(channelId),
        is_group: isGroup, text: body, source: 'wolf',
      });
      if (data?.reply) await message.sendReply(data.reply);
    } catch (e) {
      await log('error', `Message handling failed: ${e.message}`);
    }
  }

  async function autoPost() {
    try {
      const { data } = await api.get('/api/bot/autopost');
      if (!data || !data.message) return;
      const channels = await client.channel.fetch();
      let sent = 0;
      for (const ch of channels || []) {
        try { await client.messaging.sendChannelMessage(ch.id, data.message); sent++; }
        catch (_) { /* ignore per-channel failures */ }
      }
      await log('info', `Auto-chat posted to ${sent} channel(s).`);
    } catch (e) {
      await log('error', `Auto-chat failed: ${e.message}`);
    }
  }

  let autoTimer = null;
  client.on('channelMessage', async (message) => handle(message, true));
  client.on('privateMessage', async (message) => handle(message, false));
  client.on('ready', async () => {
    await loadTriggers();
    await log('info', 'Emmie is ready and logged in ✨');
    if (!autoTimer) {
      let mins = 10;
      try {
        const { data } = await api.get('/api/config');
        if (data.auto_post_interval_minutes) mins = Number(data.auto_post_interval_minutes) || 10;
      } catch (_) {}
      mins = Math.max(1, mins);
      autoTimer = setInterval(autoPost, mins * 60 * 1000);
      await log('info', `Auto-chat scheduled every ${mins} minute(s).`);
    }
  });
  client.on('disconnected', async () => { await log('warn', 'Emmie disconnected — attempting to reconnect…'); });
  client.on('reconnecting', async () => { await log('info', 'Reconnecting to WOLF…'); });
  client.on('reconnected', async () => { await log('info', 'Reconnected to WOLF ✨'); });

  await log('info', 'Connecting to WOLF…');
  await client.login();
}

process.on('uncaughtException', async (e) => { await log('error', `Uncaught: ${e.message}`); });
process.on('unhandledRejection', async (e) => { await log('error', `Rejection: ${e?.message || e}`); });

main().catch(async (e) => {
  await log('error', `Login/connection failed: ${e.message}. Retrying automatically in 30s.`);
  await sleep(30000);
  process.exit(1); // supervisor restarts us; we retry forever, never staying offline
});
