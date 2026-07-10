# Getting Emmie online 24/7 (always-on hosting)

Your Emergent **dashboard + API** are already deployed and run 24/7. The only piece that
needs a separate always-on home is the **bot process** (Node.js), because the Emergent
production server doesn't include the Node runtime.

Good news: this `bot/` folder can run **anywhere** and simply talks to your live dashboard
over the internet. Pick ONE option below.

---

## What the bot needs (environment variables)

| Variable                | Required | Example                                            |
|-------------------------|----------|----------------------------------------------------|
| `WOLF_EMAIL`            | ✅        | your-bot@email.com                                 |
| `WOLF_PASSWORD`         | ✅        | your-bot-password                                  |
| `BACKEND_INTERNAL_URL`  | ✅        | https://palringo-wolf-bot.emergent.host            |
| `BOT_KEYWORD`           | optional | q  (default)                                       |
| `WOLF_DEVELOPER_ID`     | optional | your WOLF user id                                  |
| `WOLF_ONLINE_STATE`     | optional | 1 = online (default)                               |

- Build command: `yarn install --ignore-engines`
- Start command: `node index.js`

---

## Option A — Railway (recommended, free tier)

1. Put this project on GitHub (Emergent has a "Push to GitHub" button), or upload just this
   `bot/` folder to a new GitHub repo.
2. Go to https://railway.app → **New Project → Deploy from GitHub repo** → pick your repo.
3. In the service **Settings**:
   - **Root Directory**: `bot`  (skip if the repo is only the bot folder)
   - **Build Command**: `yarn install --ignore-engines`
   - **Start Command**: `node index.js`
4. Open the **Variables** tab and add the env vars from the table above.
5. Click **Deploy**. Open the **Deploy Logs** — you should see
   `Emmie is ready and logged in ✨`.
6. Done. Railway keeps her running 24/7. Close your laptop anytime.

---

## Option B — Render (free tier)

1. Push this project to GitHub.
2. Go to https://render.com → **New → Background Worker** → connect your repo.
3. Settings:
   - **Root Directory**: `bot`
   - **Build Command**: `yarn install --ignore-engines`
   - **Start Command**: `node index.js`
4. Add the env vars from the table above.
5. **Create Background Worker** → watch logs for `Emmie is ready and logged in ✨`.

---

## Option C — Any VPS (DigitalOcean / Linode / EC2)

```bash
# on the server (Ubuntu example)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
npm i -g yarn pm2

git clone <your-repo> && cd <repo>/bot
yarn install --ignore-engines

# set env vars (or use a .env with pm2)
export WOLF_EMAIL="..." WOLF_PASSWORD="..." BACKEND_INTERNAL_URL="https://palringo-wolf-bot.emergent.host"

pm2 start index.js --name emmie      # keeps her running & auto-restarts
pm2 startup && pm2 save               # survive server reboots
```

---

## How to confirm it worked

- The host's **logs** should show `Emmie is ready and logged in ✨`.
- Your dashboard **Live Console** will show her activity (she posts logs to the API).
- Message her on WOLF with `q help`.

## Notes
- All of Emmie's brains (AI replies, tarot, games, auto-chat) live in your Emergent backend.
  The externally-hosted bot is just the "phone line" to WOLF — so you still edit her
  personality, commands and settings from your dashboard as normal.
- Need help? Email **support@emergent.sh**.
