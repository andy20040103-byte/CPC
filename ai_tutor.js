(function () {
  const NOTES_KEY = 'cpc_ai_notes';
  const DELETED_PRESETS_KEY = 'cpc_deleted_preset_notes';
  const CONFIG_KEY = 'cpc_ai_config';

  let notes = [];
  try {
    notes = JSON.parse(localStorage.getItem(NOTES_KEY) || '[]');
  } catch {
    notes = [];
  }

  let deletedPresets = [];
  try {
    deletedPresets = JSON.parse(localStorage.getItem(DELETED_PRESETS_KEY) || '[]');
  } catch {
    deletedPresets = [];
  }

  // Merge preset notes (notes added via assistant Q&A) unless user deleted them
  const presetNotes = window.CPC_PRESET_NOTES || [];
  let mergedNew = false;
  presetNotes.forEach(pn => {
    if (deletedPresets.includes(pn.id)) return;
    const existingIdx = notes.findIndex(n => n.id === pn.id);
    if (existingIdx < 0) {
      notes.push(pn);
      mergedNew = true;
    }
  });
  if (mergedNew) {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  }

  let config = {
    provider: 'gemini',
    apiKey: '',
    model: 'gemini-2.5-flash',
    endpoint: 'https://api.openai.com/v1/chat/completions'
  };
  try {
    const saved = JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}');
    config = { ...config, ...saved };
  } catch {
    // ignore
  }

  const state = {
    activeNoteId: null,
    draftContext: null, // { anchorKey, anchorLabel, selectedText, contextText }
    isSending: false,
    view: 'thread' // 'thread' | 'list' | 'settings'
  };

  // DOM
  const mainEl = document.getElementById('mainContent');
  const navNotesBtn = document.getElementById('navNotesBtn');
  const notesTotalBadge = document.getElementById('notesTotalBadge');
  const selectionBtn = document.getElementById('aiSelectionBtn');

  const drawer = document.getElementById('aiDrawer');
  const drawerBackdrop = document.getElementById('aiDrawerBackdrop');
  const closeBtn = document.getElementById('aiCloseBtn');
  const allNotesBtn = document.getElementById('aiAllNotesBtn');
  const settingsBtn = document.getElementById('aiSettingsBtn');

  const settingsPanel = document.getElementById('aiSettingsPanel');
  const providerSelect = document.getElementById('aiProviderSelect');
  const apiKeyInput = document.getElementById('aiApiKeyInput');
  const modelInput = document.getElementById('aiModelInput');
  const endpointRow = document.getElementById('aiEndpointRow');
  const endpointInput = document.getElementById('aiEndpointInput');
  const settingsSaveBtn = document.getElementById('aiSettingsSaveBtn');
  const settingsCancelBtn = document.getElementById('aiSettingsCancelBtn');

  const notesListPanel = document.getElementById('aiNotesListPanel');
  const threadPanel = document.getElementById('aiThreadPanel');
  const quoteBox = document.getElementById('aiQuoteBox');
  const quoteLoc = document.getElementById('aiQuoteLoc');
  const quoteText = document.getElementById('aiQuoteText');
  const deleteNoteBtn = document.getElementById('aiDeleteNoteBtn');
  const quickChips = document.getElementById('aiQuickChips');
  const messagesEl = document.getElementById('aiMessages');
  const aiForm = document.getElementById('aiForm');
  const aiInput = document.getElementById('aiInput');
  const aiSendBtn = document.getElementById('aiSendBtn');

  let pendingSelection = null;

  function saveNotes() {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    updateBadge();
  }

  function saveConfig() {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  }

  function updateBadge() {
    if (notesTotalBadge) notesTotalBadge.textContent = notes.length;
  }
  updateBadge();

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatAiText(text) {
    let s = escapeHtml(text || '');
    s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\n/g, '<br>');
    return s;
  }

  function showDrawer(viewName = 'thread') {
    state.view = viewName;
    drawer.classList.remove('hidden');
    drawerBackdrop.classList.remove('hidden');
    renderDrawer();
  }

  function hideDrawer() {
    drawer.classList.add('hidden');
    drawerBackdrop.classList.add('hidden');
  }

  function getActiveNote() {
    if (!state.activeNoteId) return null;
    return notes.find(n => n.id === state.activeNoteId) || null;
  }

  function renderDrawer() {
    settingsPanel.classList.toggle('hidden', state.view !== 'settings');
    notesListPanel.classList.toggle('hidden', state.view !== 'list');
    threadPanel.classList.toggle('hidden', state.view !== 'thread');

    if (state.view === 'settings') {
      providerSelect.value = config.provider;
      apiKeyInput.value = config.apiKey;
      modelInput.value = config.model;
      endpointInput.value = config.endpoint;
      endpointRow.classList.toggle('hidden', config.provider !== 'openai');
      return;
    }

    if (state.view === 'list') {
      renderNotesList();
      return;
    }

    renderThread();
  }

  function renderNotesList() {
    if (!notes.length) {
      notesListPanel.innerHTML = `
        <div class="ai-empty-state">
          <div style="font-size:32px;margin-bottom:8px;">📝</div>
          <p style="margin:0 0 6px;font-weight:600;">目前還沒有 AI 問答筆記</p>
          <p style="margin:0;font-size:13px;color:var(--text-muted);">
            在左側任一病例、會考重點或題庫上<strong>反白選取文字</strong>，就會跳出「✨ 問 AI 這個重點」按鈕！問答完成後會自動留在該處當作筆記。
          </p>
        </div>
      `;
      return;
    }

    const groups = new Map();
    const order = ['vol1', 'vol2', 'vol3', 'vol4', 'vol5', 'vol6', 'vol7', 'other'];
    const volNames = {
      vol1: 'Vol.1 · MCL / ARDS / Lung cGVHD',
      vol2: 'Vol.2 · 心臟移植 PGD',
      vol3: 'Vol.3 · 腦室內膠質瘤 ASTRO PNC',
      vol4: 'Vol.4 · 胎兒開放性脊柱裂',
      vol5: 'Vol.5 · LAM 雙側肺移植',
      vol6: 'Vol.6 · AITL 血管免疫母細胞淋巴瘤',
      vol7: 'Vol.7 · d-TGA 大動脈轉位',
      other: '其他章節筆記'
    };

    notes.forEach(n => {
      const m = /^vol[1-7]/.exec(n.volId || n.anchorKey || '');
      const key = m ? m[0] : 'other';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(n);
    });

    notesListPanel.innerHTML = `
      <div class="ai-notes-list-head">
        <span>共 ${notes.length} 筆問答筆記（依章節分類）</span>
      </div>
      <div class="ai-notes-cards">
        ${order.filter(k => groups.has(k)).map(k => {
          const list = [...groups.get(k)].sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
          return `
            <div class="ai-chapter-group">
              <div class="ai-chapter-heading">${escapeHtml(volNames[k])} (${list.length})</div>
              ${list.map(n => {
                const dt = new Date(n.updatedAt || n.createdAt);
                const timeStr = `${dt.getMonth() + 1}/${dt.getDate()} ${dt.getHours().toString().padStart(2, '0')}:${dt.getMinutes().toString().padStart(2, '0')}`;
                const lastMsg = n.messages[n.messages.length - 1];
                return `
                  <div class="ai-note-list-item" data-open-note-item="${n.id}">
                    <div class="ai-note-item-top">
                      <span class="tag primary">${escapeHtml(n.anchorLabel || 'CPC 筆記')}</span>
                      <span class="ai-note-time">${timeStr} · ${n.messages.length} 則對話</span>
                    </div>
                    <div class="ai-note-item-quote">「${escapeHtml(n.selectedText.slice(0, 80))}${n.selectedText.length > 80 ? '…' : ''}」</div>
                    ${lastMsg ? `<div class="ai-note-item-preview">${escapeHtml(lastMsg.text.slice(0, 90))}${lastMsg.text.length > 90 ? '…' : ''}</div>` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          `;
        }).join('')}
      </div>
    `;

    notesListPanel.querySelectorAll('[data-open-note-item]').forEach(el => {
      el.addEventListener('click', () => {
        state.activeNoteId = el.dataset.openNoteItem;
        state.draftContext = null;
        showDrawer('thread');
      });
    });
  }

  function renderThread() {
    const note = getActiveNote();
    const ctx = note || state.draftContext;

    if (ctx) {
      quoteBox.classList.remove('hidden');
      quoteLoc.textContent = ctx.anchorLabel || '選取段落';
      quoteText.textContent = ctx.selectedText;
      deleteNoteBtn.classList.toggle('hidden', !note);
      quickChips.classList.remove('hidden');
    } else {
      quoteBox.classList.add('hidden');
      deleteNoteBtn.classList.add('hidden');
      quickChips.classList.add('hidden');
    }

    const msgs = note ? note.messages : [];
    if (!msgs.length) {
      const hasKey = Boolean(config.apiKey.trim()) || (config.provider === 'openai' && /localhost|127\.0\.0\.1/.test(config.endpoint));
      messagesEl.innerHTML = `
        <div class="ai-empty-state">
          <p style="margin:0 0 8px;font-weight:600;">👋 有什麼想問這段內容的嗎？</p>
          <p style="margin:0;font-size:13px;color:var(--text-muted);">
            你可以直接點上方的快速提問按鈕，或在下方輸入任何問題。問答記錄會自動保存在你剛剛選取的位置！
          </p>
          ${!hasKey ? `
            <div class="ai-key-warning">
              ⚠️ 尚未設定 AI API Key，請先點右上角 <strong>「⚙️ 設定」</strong> 貼上你的 Google Gemini 或 OpenAI API Key 即可開始對話。
            </div>
          ` : ''}
        </div>
      `;
    } else {
      messagesEl.innerHTML = msgs.map(m => `
        <div class="ai-msg ${m.role === 'user' ? 'ai-msg-user' : 'ai-msg-assistant'}">
          <div class="ai-msg-role">${m.role === 'user' ? '你' : '👩‍⚕️ AI 家教'}</div>
          <div class="ai-msg-bubble">${formatAiText(m.text)}</div>
        </div>
      `).join('');

      if (state.isSending) {
        messagesEl.innerHTML += `
          <div class="ai-msg ai-msg-assistant">
            <div class="ai-msg-role">👩‍⚕️ AI 家教</div>
            <div class="ai-msg-bubble ai-typing">思考中，正在整理重點與簡寫全名...</div>
          </div>
        `;
      }
    }

    messagesEl.scrollTop = messagesEl.scrollHeight;
    aiSendBtn.disabled = state.isSending;
    aiInput.disabled = state.isSending;
  }

  async function callAI(noteRecord) {
    const systemPrompt = [
      '你是醫學院 B11「臨床病理討論 (CPC)」的專業 AI 家教。',
      '請使用繁體中文回答，語氣親切、條理清晰、重點明確。',
      '重要規則：回答中若出現任何醫學英文簡寫（例如 LAM、ATS/JRS、PGD、IABP、SIADH、AITL、d-TGA 等），請在第一次出現時於後方括號附上「英文全名與中文翻譯」。',
      noteRecord.anchorLabel ? `目前章節位置：${noteRecord.anchorLabel}` : '',
      noteRecord.selectedText ? `學生選取提問的原文片段：「${noteRecord.selectedText}」` : '',
      noteRecord.contextText && noteRecord.contextText !== noteRecord.selectedText
        ? `所在段落上下文參考：${noteRecord.contextText.slice(0, 1200)}`
        : ''
    ].filter(Boolean).join('\n');

    if (config.provider === 'gemini') {
      const apiKey = config.apiKey.trim();
      if (!apiKey) throw new Error('請先於右上角「⚙️ 設定」填入 Google Gemini API Key。');
      const model = (config.model || 'gemini-2.5-flash').trim();
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const contents = noteRecord.messages.map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.text }]
      }));

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || `Gemini API 錯誤 (${res.status})`);
      }
      const reply = data?.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
      if (!reply) throw new Error('AI 未回傳內容，請稍後再試。');
      return reply;
    }

    // OpenAI / compatible
    const endpoint = (config.endpoint || 'https://api.openai.com/v1/chat/completions').trim();
    const apiKey = config.apiKey.trim();
    const isLocal = /localhost|127\.0\.0\.1/.test(endpoint);
    if (!apiKey && !isLocal) throw new Error('請先於右上角「⚙️ 設定」填入 API Key。');

    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

    const messages = [
      { role: 'system', content: systemPrompt },
      ...noteRecord.messages.map(m => ({ role: m.role, content: m.text }))
    ];

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: (config.model || 'gpt-4o-mini').trim(),
        messages
      })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `API 錯誤 (${res.status})`);
    }
    const reply = data?.choices?.[0]?.message?.content || '';
    if (!reply) throw new Error('AI 未回傳內容，請稍後再試。');
    return reply;
  }

  async function sendMessage(userText) {
    const trimmed = (userText || '').trim();
    if (!trimmed || state.isSending) return;

    let note = getActiveNote();
    if (!note) {
      const ctx = state.draftContext || {
        anchorKey: 'general',
        anchorLabel: '一般提問',
        selectedText: '（自由提問）',
        contextText: ''
      };
      note = {
        id: 'note_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        anchorKey: ctx.anchorKey,
        anchorLabel: ctx.anchorLabel,
        selectedText: ctx.selectedText,
        contextText: ctx.contextText,
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      notes.push(note);
      state.activeNoteId = note.id;
      state.draftContext = null;
    }

    note.messages.push({ role: 'user', text: trimmed, ts: Date.now() });
    note.updatedAt = Date.now();
    saveNotes();
    aiInput.value = '';

    state.isSending = true;
    renderThread();

    try {
      const reply = await callAI(note);
      note.messages.push({ role: 'assistant', text: reply, ts: Date.now() });
      note.updatedAt = Date.now();
      saveNotes();
      decorateAnchors();
    } catch (err) {
      note.messages.push({
        role: 'assistant',
        text: `⚠️ **無法取得 AI 回覆**：${err.message}`,
        ts: Date.now()
      });
      note.updatedAt = Date.now();
      saveNotes();
      decorateAnchors();
    } finally {
      state.isSending = false;
      renderThread();
    }
  }

  // Highlight selected text inside an anchor element
  function highlightTextInElement(rootEl, searchText, noteId) {
    if (!searchText || searchText.length < 2 || searchText === '（自由提問）') return;
    const needle = searchText.trim();
    if (needle.length < 2) return;

    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (parent.closest('.ai-note-dock, .ai-note-highlight, button, script, style')) {
          return NodeFilter.FILTER_REJECT;
        }
        return node.nodeValue.includes(needle) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    });

    const textNode = walker.nextNode();
    if (!textNode) return;

    const val = textNode.nodeValue;
    const idx = val.indexOf(needle);
    if (idx < 0) return;

    const before = document.createTextNode(val.slice(0, idx));
    const mark = document.createElement('mark');
    mark.className = 'ai-note-highlight';
    mark.dataset.openNote = noteId;
    mark.title = '點擊查看 AI 問答筆記';
    mark.textContent = needle;
    const after = document.createTextNode(val.slice(idx + needle.length));

    const parent = textNode.parentNode;
    parent.insertBefore(before, textNode);
    parent.insertBefore(mark, textNode);
    parent.insertBefore(after, textNode);
    parent.removeChild(textNode);
  }

  function decorateAnchors() {
    if (!mainEl) return;

    // Remove existing docks & unwrap highlights for clean re-render
    mainEl.querySelectorAll('.ai-note-dock').forEach(el => el.remove());
    mainEl.querySelectorAll('mark.ai-note-highlight').forEach(mark => {
      const parent = mark.parentNode;
      if (!parent) return;
      parent.replaceChild(document.createTextNode(mark.textContent), mark);
      parent.normalize();
    });

    if (!notes.length) return;

    const byAnchor = new Map();
    notes.forEach(n => {
      if (!n.anchorKey) return;
      if (!byAnchor.has(n.anchorKey)) byAnchor.set(n.anchorKey, []);
      byAnchor.get(n.anchorKey).push(n);
    });

    mainEl.querySelectorAll('[data-note-anchor]').forEach(el => {
      const key = el.dataset.noteAnchor;
      const list = byAnchor.get(key);
      if (!list || !list.length) return;

      list.forEach(n => highlightTextInElement(el, n.selectedText, n.id));

      const dock = document.createElement('div');
      dock.className = 'ai-note-dock';
      dock.innerHTML = list.map(n => {
        const preview = n.selectedText.length > 22 ? n.selectedText.slice(0, 22) + '…' : n.selectedText;
        return `
          <button type="button" class="ai-note-pill" data-open-note="${n.id}" title="點擊查看完整 AI 問答筆記">
            💬 AI 筆記：「${escapeHtml(preview)}」<span class="ai-note-count">${n.messages.length} 則</span>
          </button>
        `;
      }).join('');
      el.appendChild(dock);
    });

    mainEl.querySelectorAll('[data-open-note]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        state.activeNoteId = el.dataset.openNote;
        state.draftContext = null;
        showDrawer('thread');
      });
    });
  }

  // Selection detection inside mainContent
  function handleSelectionChange() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      selectionBtn.classList.add('hidden');
      pendingSelection = null;
      return;
    }

    const text = sel.toString().trim();
    if (text.length < 2) {
      selectionBtn.classList.add('hidden');
      pendingSelection = null;
      return;
    }

    const range = sel.getRangeAt(0);
    const common = range.commonAncestorContainer;
    const el = common.nodeType === 1 ? common : common.parentElement;
    if (!el || !mainEl.contains(el) || el.closest('.ai-note-dock, button')) {
      selectionBtn.classList.add('hidden');
      pendingSelection = null;
      return;
    }

    const anchorEl = el.closest('[data-note-anchor]');
    const anchorKey = anchorEl?.dataset.noteAnchor || 'general';
    const anchorLabel = anchorEl?.dataset.noteLabel || 'CPC 內容';
    const contextText = (anchorEl ? anchorEl.innerText : el.innerText || '').trim();

    pendingSelection = {
      anchorKey,
      anchorLabel,
      selectedText: text.slice(0, 400),
      contextText
    };

    const rect = range.getBoundingClientRect();
    const btnWidth = 150;
    const left = Math.max(12, Math.min(window.innerWidth - btnWidth - 12, rect.left + rect.width / 2 - btnWidth / 2));
    const top = rect.top > 56 ? rect.top - 42 : rect.bottom + 8;

    selectionBtn.style.left = `${left}px`;
    selectionBtn.style.top = `${top}px`;
    selectionBtn.classList.remove('hidden');
  }

  document.addEventListener('mouseup', () => setTimeout(handleSelectionChange, 10));
  document.addEventListener('touchend', () => setTimeout(handleSelectionChange, 50));
  document.addEventListener('scroll', () => {
    if (!selectionBtn.classList.contains('hidden')) {
      selectionBtn.classList.add('hidden');
    }
  }, true);

  selectionBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!pendingSelection) return;

    const existing = notes.find(
      n => n.anchorKey === pendingSelection.anchorKey && n.selectedText === pendingSelection.selectedText
    );
    if (existing) {
      state.activeNoteId = existing.id;
      state.draftContext = null;
    } else {
      state.activeNoteId = null;
      state.draftContext = pendingSelection;
    }

    selectionBtn.classList.add('hidden');
    window.getSelection()?.removeAllRanges();
    showDrawer('thread');
    setTimeout(() => aiInput.focus(), 100);
  });

  // Topbar & Drawer Events
  navNotesBtn?.addEventListener('click', () => {
    showDrawer('list');
  });

  closeBtn.addEventListener('click', hideDrawer);
  drawerBackdrop.addEventListener('click', hideDrawer);

  allNotesBtn.addEventListener('click', () => {
    showDrawer('list');
  });

  settingsBtn.addEventListener('click', () => {
    showDrawer(state.view === 'settings' ? (state.activeNoteId || state.draftContext ? 'thread' : 'list') : 'settings');
  });

  providerSelect.addEventListener('change', () => {
    const p = providerSelect.value;
    endpointRow.classList.toggle('hidden', p !== 'openai');
    if (p === 'gemini' && (!modelInput.value || modelInput.value.startsWith('gpt'))) {
      modelInput.value = 'gemini-2.5-flash';
    } else if (p === 'openai' && modelInput.value.startsWith('gemini')) {
      modelInput.value = 'gpt-4o-mini';
    }
  });

  settingsPanel.querySelectorAll('[data-model-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      providerSelect.value = btn.dataset.providerPreset;
      modelInput.value = btn.dataset.modelPreset;
      endpointRow.classList.toggle('hidden', providerSelect.value !== 'openai');
    });
  });

  settingsSaveBtn.addEventListener('click', () => {
    config.provider = providerSelect.value;
    config.apiKey = apiKeyInput.value.trim();
    config.model = modelInput.value.trim() || (config.provider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini');
    config.endpoint = endpointInput.value.trim() || 'https://api.openai.com/v1/chat/completions';
    saveConfig();
    showDrawer(state.activeNoteId || state.draftContext ? 'thread' : 'list');
  });

  settingsCancelBtn.addEventListener('click', () => {
    showDrawer(state.activeNoteId || state.draftContext ? 'thread' : 'list');
  });

  deleteNoteBtn.addEventListener('click', () => {
    if (!state.activeNoteId) return;
    if (state.activeNoteId.startsWith('preset_') && !deletedPresets.includes(state.activeNoteId)) {
      deletedPresets.push(state.activeNoteId);
      localStorage.setItem(DELETED_PRESETS_KEY, JSON.stringify(deletedPresets));
    }
    notes = notes.filter(n => n.id !== state.activeNoteId);
    state.activeNoteId = null;
    saveNotes();
    decorateAnchors();
    showDrawer('list');
  });

  quickChips.querySelectorAll('[data-ai-prompt]').forEach(btn => {
    btn.addEventListener('click', () => {
      sendMessage(btn.dataset.aiPrompt);
    });
  });

  aiForm.addEventListener('submit', (e) => {
    e.preventDefault();
    sendMessage(aiInput.value);
  });

  aiInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(aiInput.value);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !drawer.classList.contains('hidden')) {
      hideDrawer();
    }
  });

  window.CPCAITutor = {
    decorateAnchors
  };

  // Initial decoration after app.js renders
  decorateAnchors();
})();
