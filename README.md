# Priority Agent - AI-Powered Task Management

A self-contained web application that uses Claude AI to analyze your emails, calendar, and todos to help you focus on what matters most.

## Features

✅ **AI-Powered Priority Analysis** - Analyzes Gmail and Calendar to surface urgent items
✅ **Learning System** - Gets smarter based on your feedback  
✅ **Manual Todo Management** - Add your own tasks
✅ **Marketing Email Summarizer** - Quick scan of promotional emails
✅ **Completion Tracking** - Mark items as done, delegated, or recurring
✅ **Trello Integration** - (Ready to configure)
✅ **Persistent Storage** - SQLite database for all data

## Quick Start

### 1. Install Dependencies

```bash
cd priority-agent-app
npm install
```

### 2. Configure Environment

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` and add your API keys:

```env
ANTHROPIC_API_KEY=sk-ant-your-key-here
GMAIL_MCP_URL=https://gmail.mcp.claude.com/mcp
CALENDAR_MCP_URL=https://calendarmcp.googleapis.com/mcp/v1
```

**Getting Your Anthropic API Key:**
1. Go to https://console.anthropic.com/
2. Sign in or create an account
3. Navigate to "API Keys"
4. Create a new key
5. Copy and paste into `.env`

**Note:** The MCP URLs for Gmail and Calendar should work as-is if you're already connected to these services in Claude.ai. If not, you'll need to set up MCP authentication separately.

### 3. Run the Application

```bash
npm start
```

Visit `http://localhost:3000` in your browser!

## How to Use

### First Time Setup

1. **Add Some Todos** - Use the "Your Todos" section to add manual tasks
2. **Click "Analyze Priorities"** - AI will fetch your emails and calendar
3. **Give Feedback** - Use the feedback buttons to teach the AI what's important
4. **Mark Completion** - Track what you've done vs. what's recurring

### The Learning Cycle

The AI improves over time through your feedback:

- **✓ Correct** - AI learns this type of item IS important
- **⚠ Not My Task** - AI learns this type of item is for someone else
- **✗ Wrong** - AI learns this type of item is NOT urgent
- **⏰ Outdated** - AI learns to filter out old items

### Completion Tracking

- **✓ Done** - Removes from list (you completed it)
- **↪ Not Doing** - Removes from list (delegated or decided not to do)
- **🔁 Keep Reminding** - Stays on future analyses until you complete it

## Adding Trello Integration

### 1. Get Your Trello Credentials

1. Go to https://trello.com/power-ups/admin
2. Create a new Power-Up (or use existing)
3. Get your **API Key**
4. Generate a **Token** with read access to your boards
5. Get your **Board ID**:
   - Open your Trello board
   - Add `.json` to the end of the URL
   - Look for `"id"` in the JSON

### 2. Add to `.env`

```env
TRELLO_API_KEY=your_api_key_here
TRELLO_TOKEN=your_token_here
TRELLO_BOARD_ID=your_board_id_here
```

### 3. Restart the Server

The Trello section will automatically appear when configured!

## Deployment Options

### Option 1: Deploy to Heroku

1. Install Heroku CLI
2. Create a Heroku app:
   ```bash
   heroku create your-priority-agent
   ```
3. Set environment variables:
   ```bash
   heroku config:set ANTHROPIC_API_KEY=your_key
   ```
4. Deploy:
   ```bash
   git push heroku main
   ```

### Option 2: Deploy to Railway

1. Go to https://railway.app
2. Create new project
3. Connect your GitHub repo
4. Add environment variables in Railway dashboard
5. Deploy!

### Option 3: Run on Your Own Server

1. Install Node.js on your server
2. Clone the repo
3. Configure `.env`
4. Run with a process manager:
   ```bash
   npm install -g pm2
   pm2 start server.js --name priority-agent
   pm2 save
   pm2 startup
   ```

## Cost Estimate

With normal daily usage (analyzing 2-3 times per day):
- **$1-5 per month** in Claude API costs
- Emails/calendar checks use ~100-200K tokens per analysis
- Claude Sonnet 4: $3/million input tokens, $15/million output tokens

## Database

All data is stored in `priority-agent.db` (SQLite):
- Manual todos
- Feedback history (for learning)
- Completion tracking
- Recurring items

**Backup your database:**
```bash
cp priority-agent.db priority-agent-backup.db
```

## Extending the App

### Adding New Data Sources

1. Add API endpoint in `server.js`
2. Update the analysis prompt to include new data
3. Add UI section in `index.html`

Example integrations you could add:
- Slack messages
- GitHub issues
- Linear tasks
- Notion pages
- Custom APIs

### Customizing the AI Prompt

Edit the prompt in `server.js` (line ~140) to:
- Change prioritization logic
- Add specific context about your role
- Include custom rules
- Adjust output format

## Troubleshooting

### "API error: Invalid API key"
- Check that your `ANTHROPIC_API_KEY` in `.env` is correct
- Make sure you've restarted the server after changing `.env`

### "Failed to fetch emails"
- Verify MCP URLs in `.env`
- Check that you're authenticated with Gmail/Calendar in Claude.ai
- MCP authentication is tied to your Claude.ai account

### Database errors
- Delete `priority-agent.db` to reset (loses all data)
- Check file permissions

### Port already in use
- Change `PORT=3000` to something else in `.env`
- Kill existing process: `lsof -ti:3000 | xargs kill`

## Security Notes

- **Never commit `.env` to git** - It's in `.gitignore`
- Your API key gives access to your Claude account - keep it secret
- The app stores data locally in SQLite - no external database needed
- MCP connections use your Claude.ai authentication

## Support

Questions? Issues?
- Check the troubleshooting section above
- Review the code comments in `server.js`
- Look at the API responses in browser console (F12)

## License

MIT - Do whatever you want with this code!
