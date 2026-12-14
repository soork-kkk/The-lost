# The Lost Discord Bot v2

All JavaScript files (`index.js`, `store.js`, and `deploy-commands.js`) are in the repository root; there is no `src` folder. Keep `package.json` beside these files.

A configurable Discord bot for The Lost FiveM faction. **The bot does not create public channels or categories.** Administrators create channels themselves, then map them with slash commands.

## Included workflows
- Daily farm proof: image attachment in configured farm channel marks the day complete; absent proof is marked missed after midnight Saudi time.
- Daily reminder (default 13:00 Asia/Riyadh), weekly farm report.
- Leave request, staff approval/rejection, role snapshot/removal, automatic restoration and early-end button.
- Rules sections add/edit (same title updates), delete, and select-menu panel.
- Weekly voice tracking across voice channels, including solo presence, weekly top image and stored report history.
- Registration and promotion review, nickname review and automatic nickname update.
- Private tickets for complaints, inquiries, admin contact and compensation. Registration/promotion are review requests. Suggestions are submitted by modal directly to the suggestions channel (not a ticket).
- Welcome banner includes the member avatar, username, and member number.

## Railway variables
Set `DISCORD_TOKEN`, `CLIENT_ID`, `GUILD_ID`, `TIMEZONE=Asia/Riyadh` in Railway Variables. Never paste the token into chat or commit it to GitHub.

## Deploy
- Build: `npm install`
- Start: `npm start`
- One-time command registration: run `npm run deploy` after setting variables. Do not put it in the persistent start command.
- Bot needs Server Members Intent, Message Content Intent and Guild Voice States intent enabled in Discord Developer Portal. Grant View Channels, Send Messages, Embed Links, Attach Files, Read Message History, Manage Channels (private ticket creation), Manage Roles, Manage Nicknames. Place bot role above roles it must manage.

## Configure in Discord
1. `/set-staff-role role:@Staff` and `/set-member-role role:@Members`
2. `/set-farm-channel channel:#farm-proof`
3. `/set-report-channel channel:#reports`
4. `/set-review-channel channel:#staff-review` (staff-only channel; configure permissions yourself)
5. `/set-suggestion-channel channel:#suggestions`
6. For each existing panel room, run `/set-panel-channel type:<complaint|inquiry|admin|compensation|registration|promotion|nickname|leave|rules|suggestions> channel:#existing-channel`, then `/post-panel type:<same-type>`.
7. Use `/rules-add` and `/rules-delete`, then `/rules-panel` to publish/update the rules menu.
8. Use `/lost-status` to review configuration and `/lost-help` for command summary.

No `/setup` command exists. The bot never provisions public rooms. It creates a private ticket channel only when a member deliberately opens one.

## Persistence warning
The database is written to `data/store.json`. On Railway, attach a persistent Volume mounted at `/app/data` (confirm the service working directory is `/app`) or records may be lost after redeploy/restart. Keep backups of this file.

## Important limitations to test before production
- Configure review and ticket permissions carefully; ensure the bot can create private ticket channels and manage the intended roles.
- Role restoration can only restore roles that still exist and that the bot is allowed to manage.
- Weekly voice accounting persists sessions and adds elapsed time to the session's starting week; sessions spanning the Sunday boundary should be ended/restarted for exact split-week accounting.
- Farm proof detection verifies an image attachment exists, not that it truly shows 750 pieces; staff should verify evidence.
- The reminder mentions the configured member role; otherwise it uses @here. Configure the member role with `/set-member-role`.
- Test every workflow in a private test server before production use.
