// API base URL
const API_BASE = window.location.origin;

// DOM Elements
const analyzeBtn = document.getElementById('analyzeBtn');
const marketingBtn = document.getElementById('marketingBtn');
const refreshTodosBtn = document.getElementById('refreshTodosBtn');
const todoInput = document.getElementById('todoInput');
const addTodoBtn = document.getElementById('addTodoBtn');
const todoList = document.getElementById('todoList');
const errorDiv = document.getElementById('error');

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
  loadTodos();
  
  analyzeBtn.addEventListener('click', analyzePriorities);
  marketingBtn.addEventListener('click', analyzeMarketing);
  refreshTodosBtn.addEventListener('click', loadTodos);
  addTodoBtn.addEventListener('click', addTodo);
  
  todoInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addTodo();
  });
});

// Show/hide error
function showError(message) {
  errorDiv.textContent = message;
  errorDiv.style.display = 'block';
  setTimeout(() => {
    errorDiv.style.display = 'none';
  }, 5000);
}

// Load todos from database
async function loadTodos() {
  try {
    const response = await fetch(`${API_BASE}/api/todos`);
    const todos = await response.json();
    
    if (todos.length === 0) {
      todoList.innerHTML = '<div class="empty-state">No todos yet. Add one above!</div>';
      return;
    }
    
    todoList.innerHTML = todos.map(todo => `
      <div class="todo-item">
        <div class="todo-text">${escapeHtml(todo.text)}</div>
        <div class="todo-actions">
          <button class="btn-success" onclick="completeTodo(${todo.id})">✓ Done</button>
          <button class="btn-danger" onclick="deleteTodo(${todo.id})">✗ Delete</button>
        </div>
      </div>
    `).join('');
  } catch (error) {
    showError('Failed to load todos: ' + error.message);
  }
}

// Add todo
async function addTodo() {
  const text = todoInput.value.trim();
  if (!text) return;
  
  try {
    await fetch(`${API_BASE}/api/todos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    
    todoInput.value = '';
    loadTodos();
  } catch (error) {
    showError('Failed to add todo: ' + error.message);
  }
}

// Complete todo
async function completeTodo(id) {
  try {
    await fetch(`${API_BASE}/api/todos/${id}/complete`, { method: 'PUT' });
    loadTodos();
  } catch (error) {
    showError('Failed to complete todo: ' + error.message);
  }
}

// Delete todo
async function deleteTodo(id) {
  try {
    await fetch(`${API_BASE}/api/todos/${id}`, { method: 'DELETE' });
    loadTodos();
  } catch (error) {
    showError('Failed to delete todo: ' + error.message);
  }
}

// Analyze priorities
async function analyzePriorities() {
  analyzeBtn.disabled = true;
  analyzeBtn.textContent = '⏳ Analyzing...';
  
  try {
    const response = await fetch(`${API_BASE}/api/analyze`, { method: 'POST' });
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Analysis failed');
    }
    
    displayAnalysis(data);
  } catch (error) {
    showError('Analysis failed: ' + error.message);
  } finally {
    analyzeBtn.disabled = false;
    analyzeBtn.textContent = '🔍 Analyze Priorities';
  }
}

// Display analysis results
function displayAnalysis(data) {
  // Urgent items
  const urgentSection = document.getElementById('urgentSection');
  const urgentItems = document.getElementById('urgentItems');
  
  if (data.urgent_items && data.urgent_items.length > 0) {
    urgentSection.style.display = 'block';
    urgentItems.innerHTML = data.urgent_items.map(item => `
      <div class="item urgent">
        <div class="item-title">${escapeHtml(item.title)}</div>
        <div class="item-meta">
          <span class="tag danger">${escapeHtml(item.type)}</span>
          ${item.source_date ? `<span class="tag">${escapeHtml(item.source_date)}</span>` : ''}
        </div>
        <div class="item-content"><strong>Why urgent:</strong> ${escapeHtml(item.reason)}</div>
        <div class="item-content"><strong>Action:</strong> ${escapeHtml(item.action)}</div>
        
        <div class="feedback-section">
          <div class="feedback-label">Feedback:</div>
          <div class="action-buttons">
            <button class="btn-success" onclick="sendFeedback('${escapeHtml(item.title)}', 'urgent', 'correct')">✓ Correct</button>
            <button class="btn-warning" onclick="sendFeedback('${escapeHtml(item.title)}', 'urgent', 'not_my_task')">⚠ Not My Task</button>
            <button class="btn-danger" onclick="sendFeedback('${escapeHtml(item.title)}', 'urgent', 'wrong_priority')">✗ Wrong</button>
            <button onclick="sendFeedback('${escapeHtml(item.title)}', 'urgent', 'outdated')">⏰ Outdated</button>
          </div>
        </div>
        
        <div class="feedback-section">
          <div class="feedback-label">Status:</div>
          <div class="action-buttons">
            <button class="btn-success" onclick="sendCompletion('${escapeHtml(item.title)}', 'completed')">✓ Done</button>
            <button onclick="sendCompletion('${escapeHtml(item.title)}', 'not_doing')">↪ Not Doing</button>
            <button class="secondary" onclick="sendCompletion('${escapeHtml(item.title)}', 'recurring')">🔁 Keep Reminding</button>
          </div>
        </div>
      </div>
    `).join('');
  } else {
    urgentSection.style.display = 'none';
  }
  
  // Priority emails
  const emailsSection = document.getElementById('emailsSection');
  const priorityEmails = document.getElementById('priorityEmails');
  
  if (data.priority_emails && data.priority_emails.length > 0) {
    emailsSection.style.display = 'block';
    priorityEmails.innerHTML = data.priority_emails.map(email => `
      <div class="item warning">
        <div class="item-title">${escapeHtml(email.subject)}</div>
        <div class="item-meta">
          <span class="tag warning">Email</span>
          <span>From: ${escapeHtml(email.from)}</span>
          ${email.date ? ` • ${escapeHtml(email.date)}` : ''}
        </div>
        <div class="item-content">${escapeHtml(email.priority_reason)}</div>
        ${email.suggested_response ? `<div class="item-content"><strong>Response tip:</strong> ${escapeHtml(email.suggested_response)}</div>` : ''}
        
        <div class="feedback-section">
          <div class="feedback-label">Feedback:</div>
          <div class="action-buttons">
            <button class="btn-success" onclick="sendFeedback('${escapeHtml(email.subject)}', 'email', 'correct')">✓ Correct</button>
            <button class="btn-warning" onclick="sendFeedback('${escapeHtml(email.subject)}', 'email', 'not_my_task')">⚠ Not My Task</button>
            <button class="btn-danger" onclick="sendFeedback('${escapeHtml(email.subject)}', 'email', 'wrong_priority')">✗ Wrong</button>
            <button onclick="sendFeedback('${escapeHtml(email.subject)}', 'email', 'outdated')">⏰ Outdated</button>
          </div>
        </div>
        
        <div class="feedback-section">
          <div class="feedback-label">Status:</div>
          <div class="action-buttons">
            <button class="btn-success" onclick="sendCompletion('${escapeHtml(email.subject)}', 'completed')">✓ Done</button>
            <button onclick="sendCompletion('${escapeHtml(email.subject)}', 'not_doing')">↪ Not Doing</button>
            <button class="secondary" onclick="sendCompletion('${escapeHtml(email.subject)}', 'recurring')">🔁 Keep Reminding</button>
          </div>
        </div>
      </div>
    `).join('');
  } else {
    emailsSection.style.display = 'none';
  }
  
  // Today's focus
  const scheduleSection = document.getElementById('scheduleSection');
  const todayFocus = document.getElementById('todayFocus');
  
  if (data.today_focus && data.today_focus.length > 0) {
    scheduleSection.style.display = 'block';
    todayFocus.innerHTML = data.today_focus.map(item => `
      <div class="item">
        <div class="item-title">${escapeHtml(item.time)} - ${escapeHtml(item.item)}</div>
        <div class="item-content">${escapeHtml(item.preparation)}</div>
        
        <div class="feedback-section">
          <div class="action-buttons">
            <button class="btn-success" onclick="sendCompletion('${escapeHtml(item.item)}', 'completed')">✓ Done</button>
            <button onclick="sendCompletion('${escapeHtml(item.item)}', 'not_doing')">↪ Not Doing</button>
          </div>
        </div>
      </div>
    `).join('');
  } else {
    scheduleSection.style.display = 'none';
  }
  
  // AI insights
  const insightsSection = document.getElementById('insightsSection');
  const aiInsights = document.getElementById('aiInsights');
  
  if (data.insights) {
    insightsSection.style.display = 'block';
    aiInsights.textContent = data.insights;
  } else {
    insightsSection.style.display = 'none';
  }
}

// Analyze marketing emails
async function analyzeMarketing() {
  marketingBtn.disabled = true;
  marketingBtn.textContent = '⏳ Loading...';
  
  try {
    const response = await fetch(`${API_BASE}/api/analyze-marketing`, { method: 'POST' });
    const emails = await response.json();
    
    if (!response.ok) {
      throw new Error(emails.error || 'Marketing analysis failed');
    }
    
    const marketingSection = document.getElementById('marketingSection');
    const marketingEmails = document.getElementById('marketingEmails');
    
    if (emails.length > 0) {
      marketingSection.style.display = 'block';
      marketingEmails.innerHTML = emails.map(email => `
        <div class="item">
          <div class="item-title">${escapeHtml(email.from)}</div>
          <div class="item-meta">${escapeHtml(email.subject)}</div>
          <div class="item-content">${escapeHtml(email.one_liner)}</div>
          ${email.date ? `<div class="item-meta" style="margin-top: 0.5rem;">${escapeHtml(email.date)}</div>` : ''}
        </div>
      `).join('');
    } else {
      marketingEmails.innerHTML = '<div class="empty-state">No marketing emails found</div>';
    }
  } catch (error) {
    showError('Marketing analysis failed: ' + error.message);
  } finally {
    marketingBtn.disabled = false;
    marketingBtn.textContent = '📬 Marketing Emails';
  }
}

// Send feedback
async function sendFeedback(itemText, itemType, feedbackType) {
  try {
    await fetch(`${API_BASE}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item_text: itemText, item_type: itemType, feedback_type: feedbackType })
    });
    
    // Visual confirmation
    event.target.textContent = '✓ Saved';
    setTimeout(() => {
      event.target.disabled = true;
    }, 1000);
  } catch (error) {
    showError('Failed to save feedback: ' + error.message);
  }
}

// Send completion status
async function sendCompletion(itemText, status) {
  try {
    await fetch(`${API_BASE}/api/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item_text: itemText, status: status })
    });
    
    // Visual confirmation
    event.target.textContent = '✓ Saved';
    setTimeout(() => {
      if (status !== 'recurring') {
        // Remove item from view if completed or not doing
        event.target.closest('.item').style.opacity = '0.5';
      }
    }, 1000);
  } catch (error) {
    showError('Failed to save completion: ' + error.message);
  }
}

// Utility function to escape HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
