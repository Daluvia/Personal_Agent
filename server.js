import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import db from './database.js';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// API Endpoints

// Get all todos
app.get('/api/todos', (req, res) => {
  const todos = db.prepare('SELECT * FROM todos WHERE completed = 0 ORDER BY priority DESC, created_at DESC').all();
  res.json(todos);
});

// Add todo
app.post('/api/todos', (req, res) => {
  const { text, priority = 0 } = req.body;
  const result = db.prepare('INSERT INTO todos (text, priority, source) VALUES (?, ?, ?)').run(text, priority, 'manual');
  res.json({ id: result.lastInsertRowid, text, priority });
});

// Complete todo
app.put('/api/todos/:id/complete', (req, res) => {
  db.prepare('UPDATE todos SET completed = 1 WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// Delete todo
app.delete('/api/todos/:id', (req, res) => {
  db.prepare('DELETE FROM todos WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// Save feedback
app.post('/api/feedback', (req, res) => {
  const { item_text, item_type, feedback_type } = req.body;
  const result = db.prepare('INSERT INTO feedback (item_text, item_type, feedback_type) VALUES (?, ?, ?)').run(item_text, item_type, feedback_type);
  res.json({ id: result.lastInsertRowid });
});

// Get feedback history
app.get('/api/feedback', (req, res) => {
  const feedback = db.prepare('SELECT * FROM feedback ORDER BY created_at DESC LIMIT 50').all();
  res.json(feedback);
});

// Save completion
app.post('/api/completions', (req, res) => {
  const { item_text, status } = req.body;
  
  // If recurring, add to recurring_items table
  if (status === 'recurring') {
    db.prepare('INSERT OR REPLACE INTO recurring_items (item_text, last_seen) VALUES (?, CURRENT_TIMESTAMP)').run(item_text);
  }
  
  const result = db.prepare('INSERT INTO completions (item_text, status) VALUES (?, ?)').run(item_text, status);
  res.json({ id: result.lastInsertRowid });
});

// Get recurring items
app.get('/api/recurring', (req, res) => {
  const items = db.prepare('SELECT * FROM recurring_items ORDER BY last_seen DESC').all();
  res.json(items);
});

// Remove recurring item
app.delete('/api/recurring/:id', (req, res) => {
  db.prepare('DELETE FROM recurring_items WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// Analyze priorities (calls Claude API)
app.post('/api/analyze', async (req, res) => {
  try {
    // Get feedback history
    const feedbackHistory = db.prepare('SELECT * FROM feedback ORDER BY created_at DESC LIMIT 20').all();
    const recurringItems = db.prepare('SELECT * FROM recurring_items').all();
    const manualTodos = db.prepare('SELECT * FROM todos WHERE completed = 0 AND source = "manual"').all();

    const learningContext = feedbackHistory.length > 0 
      ? `\n\nLEARNING FROM PAST FEEDBACK:\n${feedbackHistory.map(f => 
          `- ${f.item_type}: "${f.item_text}" - ${f.feedback_type}`
        ).join('\n')}`
      : '';

    const recurringContext = recurringItems.length > 0
      ? `\n\nRECURRING ITEMS TO PRIORITIZE:\n${recurringItems.map(r => 
          `- "${r.item_text}"`
        ).join('\n')}`
      : '';

    const todoContext = manualTodos.length > 0
      ? `\n\nMANUAL TODOS:\n${manualTodos.map(t => 
          `- "${t.text}"`
        ).join('\n')}`
      : '';

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 4000,
        messages: [{
          role: 'user',
          content: `Use gmail_search_emails to fetch unread emails from the last 3 days (query: "in:inbox is:unread newer_than:3d", max_results: 25). Then use calendar_list_events to fetch today's calendar events. Analyze the results and return ONLY a valid JSON object.

CRITICAL RULES:
1. For calendar events, use EXACT event titles - do not interpret or modify
2. ONLY include emails from the last 3 days. Check the date field and REJECT anything older
3. Learn from user feedback to improve prioritization${learningContext}${recurringContext}${todoContext}

The JSON must have this exact structure:

{
  "urgent_items": [{"type": "email|meeting|deadline|todo", "title": "brief description", "reason": "why urgent", "action": "next step", "source_date": "actual date from the data"}],
  "priority_emails": [{"subject": "subject", "from": "sender", "date": "email date", "priority_reason": "why it matters", "suggested_response": "guidance"}],
  "today_focus": [{"time": "HH:MM AM/PM", "item": "EXACT calendar event title", "preparation": "what to prep"}],
  "insights": "2-3 sentence strategic overview"
}

Return ONLY the JSON object. No text before or after.`
        }],
        mcp_servers: [
          {
            type: 'url',
            url: process.env.GMAIL_MCP_URL,
            name: 'gmail-mcp'
          },
          {
            type: 'url',
            url: process.env.CALENDAR_MCP_URL,
            name: 'calendar-mcp'
          }
        ]
      })
    });

    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(`API error: ${data.error?.message || response.statusText}`);
    }

    const textBlocks = data.content.filter(item => item.type === 'text');
    const responseText = textBlocks.map(item => item.text).join('\n');
    
    let cleanedResponse = responseText.trim();
    cleanedResponse = cleanedResponse.replace(/```json\s*/g, '').replace(/```\s*/g, '');
    
    const firstBrace = cleanedResponse.indexOf('{');
    const lastBrace = cleanedResponse.lastIndexOf('}');
    
    if (firstBrace === -1 || lastBrace === -1) {
      throw new Error('No valid JSON found in response');
    }
    
    cleanedResponse = cleanedResponse.substring(firstBrace, lastBrace + 1);
    const parsedAnalysis = JSON.parse(cleanedResponse);

    res.json(parsedAnalysis);

  } catch (error) {
    console.error('Analysis error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Analyze marketing emails
app.post('/api/analyze-marketing', async (req, res) => {
  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 3000,
        messages: [{
          role: 'user',
          content: `Use gmail_search_emails to search for promotional/marketing emails from the last 7 days (query: "category:promotions newer_than:7d", max_results: 30).

Analyze and return ONLY a JSON object:

{
  "marketing_emails": [
    {"from": "sender", "subject": "subject", "one_liner": "1 sentence summary of what they're offering/promoting", "date": "date"}
  ]
}

Return ONLY the JSON object. No text before or after.`
        }],
        mcp_servers: [
          {
            type: 'url',
            url: process.env.GMAIL_MCP_URL,
            name: 'gmail-mcp'
          }
        ]
      })
    });

    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(`API error: ${data.error?.message || response.statusText}`);
    }

    const textBlocks = data.content.filter(item => item.type === 'text');
    const responseText = textBlocks.map(item => item.text).join('\n');
    
    let cleanedResponse = responseText.trim();
    cleanedResponse = cleanedResponse.replace(/```json\s*/g, '').replace(/```\s*/g, '');
    
    const firstBrace = cleanedResponse.indexOf('{');
    const lastBrace = cleanedResponse.lastIndexOf('}');
    cleanedResponse = cleanedResponse.substring(firstBrace, lastBrace + 1);
    
    const parsed = JSON.parse(cleanedResponse);
    res.json(parsed.marketing_emails);

  } catch (error) {
    console.error('Marketing analysis error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Fetch Trello cards (we'll implement this)
app.get('/api/trello/cards', async (req, res) => {
  try {
    const { TRELLO_API_KEY, TRELLO_TOKEN, TRELLO_BOARD_ID } = process.env;
    
    if (!TRELLO_API_KEY || !TRELLO_TOKEN || !TRELLO_BOARD_ID) {
      return res.json({ cards: [], error: 'Trello not configured' });
    }

    const response = await fetch(
      `https://api.trello.com/1/boards/${TRELLO_BOARD_ID}/cards?key=${TRELLO_API_KEY}&token=${TRELLO_TOKEN}`
    );
    
    const cards = await response.json();
    res.json({ cards });

  } catch (error) {
    console.error('Trello error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Priority Agent running on http://localhost:${PORT}`);
  console.log(`📊 Database: priority-agent.db`);
  console.log(`🔑 Make sure to configure your .env file!`);
});
