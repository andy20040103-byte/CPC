(function () {
  const cases = window.CPC_CASES || [];
  const quizQuestions = window.CPC_QUIZ || [];
  const audioManifest = window.CPC_AUDIO_MANIFEST || {};

  const state = {
    mode: 'cases', // 'cases' | 'exam' | 'quiz'
    activeCaseId: cases[0]?.id || 'vol1',
    activeKpTab: 'all', // 'all' | 'clinical' | 'imaging' | 'pathology' | 'audio'
    examFilterVol: 'all',
    selfTestMask: false,
    searchQuery: '',
    reviewed: JSON.parse(localStorage.getItem('cpc_reviewed') || '{}'),
    theme: localStorage.getItem('cpc_theme') || 'light',
    quiz: {
      filterVol: 'all',
      filterStatus: 'all', // 'all' | 'unanswered' | 'wrong'
      orderMode: 'sequential', // 'sequential' | 'random20'
      randomIds: [],
      answers: JSON.parse(localStorage.getItem('cpc_quiz_answers') || '{}')
    },
    audio: {
      caseId: null,
      segIndex: 0,
      continuous: true,
      speed: 1.0,
      isPlaying: false,
      voiceModel: localStorage.getItem('cpc_voice_model') || 'preset_mp3',
      ttsPaused: false,
      ttsUtterance: null
    }
  };

  // DOM
  const caseListEl = document.getElementById('caseList');
  const mainEl = document.getElementById('mainContent');
  const navCasesBtn = document.getElementById('navCasesBtn');
  const navExamBtn = document.getElementById('navExamBtn');
  const examTotalBadge = document.getElementById('examTotalBadge');
  const navQuizBtn = document.getElementById('navQuizBtn');
  const quizTotalBadge = document.getElementById('quizTotalBadge');
  const progressText = document.getElementById('progressText');
  const progressFill = document.getElementById('progressFill');
  const searchInput = document.getElementById('searchInput');
  const clearSearchBtn = document.getElementById('clearSearch');
  const themeToggle = document.getElementById('themeToggle');
  const menuToggle = document.getElementById('menuToggle');
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');

  // Audio DOM
  const audioBar = document.getElementById('audioPlayerBar');
  const tutorAudio = document.getElementById('tutorAudio');
  const audioTrackTitle = document.getElementById('audioTrackTitle');
  const audioTrackSub = document.getElementById('audioTrackSub');
  const audioPlayBtn = document.getElementById('audioPlayBtn');
  const audioPrevBtn = document.getElementById('audioPrevBtn');
  const audioNextBtn = document.getElementById('audioNextBtn');
  const audioSeek = document.getElementById('audioSeek');
  const audioCurTime = document.getElementById('audioCurTime');
  const audioDurTime = document.getElementById('audioDurTime');
  const audioSpeed = document.getElementById('audioSpeed');
  const audioVoiceModel = document.getElementById('audioVoiceModel');
  const audioContBtn = document.getElementById('audioContBtn');
  const audioCloseBtn = document.getElementById('audioCloseBtn');

  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    themeToggle.textContent = t === 'dark' ? '☀️' : '🌙';
    localStorage.setItem('cpc_theme', t);
  }
  applyTheme(state.theme);

  function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  function scrollToPlayingSegment(caseId, segId) {
    requestAnimationFrame(() => {
      const target = document.querySelector(`[data-concept-case="${caseId}"][data-concept-seg="${segId}"]`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }

  const FUN_VOICE_PERSONAS = [
    '🩺 病理科值班醫師',
    '🔬 顯微鏡研究員',
    '📚 共筆組長',
    '🧠 神經內科醫師',
    '🫀 心臟外科醫師',
    '🫁 胸腔科偵探',
    '🧪 分子生物狂熱者',
    '☕ 深夜咖啡因戰友',
    '🎯 國考出題小精靈',
    '🏥 住院醫師夥伴'
  ];

  function isTaiwanVoice(v) {
    const lang = (v.lang || '').replace(/_/g, '-');
    const name = v.name || '';
    if (/^(zh|cmn)(-Hant)?-TW\b/i.test(lang)) return true;
    if (/^(zh|cmn)(-|$)/i.test(lang) && /taiwan|台灣|臺灣/i.test(name)) return true;
    if (/taiwan|台灣|臺灣|國語（臺灣）|國語\s*\(台灣\)/i.test(name) &&
        !/zh-CN|zh-HK|zh-SG|zh-MO|china|mainland|hong\s*kong|cantonese|普通話|普通话|粵語|粤语/i.test(lang + ' ' + name)) {
      return true;
    }
    return false;
  }

  function formatFunVoiceName(v, idx) {
    const n = v.name || '';
    const short = n
      .replace(/Microsoft\s+/i, '')
      .replace(/Online\s*\(Natural\)\s*-\s*/i, '')
      .replace(/Desktop\s*-\s*/i, '')
      .replace(/Chinese\s*\(.*?\)/gi, '')
      .replace(/\(Taiwan\)|\(Traditional.*?\)|\(Simplified.*?\)/gi, '')
      .trim();

    if (/hsiaochen/i.test(n)) return '🌸 曉臻學姊（台灣自然女聲）';
    if (/yunjhe/i.test(n)) return '🩺 雲哲總醫師（台灣沉穩男聲）';
    if (/hsiaoyu/i.test(n)) return '☕ 曉雨助教（台灣親切女聲）';
    if (/hanhan/i.test(n)) return '🎀 涵涵學妹（台灣甜美女聲）';
    if (/yating/i.test(n)) return '📖 雅婷助教（台灣清晰女聲）';
    if (/zhiwei/i.test(n)) return '🎙️ 志偉學長（台灣沉穩男聲）';
    if (/mei-?jia/i.test(n)) return '🌺 美佳學姊（台灣溫柔女聲）';
    if (/google/i.test(n)) return '🤖 谷哥台灣學姊（標準國語女聲）';
    if (/\b(eddy|reed|rocko|grandpa)\b/i.test(n)) return `🎙️ ${short}（台灣男聲）`;
    if (/\b(flo|sandy|shelley|grandma)\b/i.test(n)) return `🌸 ${short}（台灣女聲）`;

    const persona = FUN_VOICE_PERSONAS[idx % FUN_VOICE_PERSONAS.length];
    return `${persona}（${short || '台灣國語'}）`;
  }

  function populateVoiceModels() {
    if (!audioVoiceModel) return;
    const prev = state.audio.voiceModel || 'preset_mp3';
    const options = [
      { value: 'preset_mp3', label: '👩‍🏫 溫柔家教姊姊（台灣精選錄音）' }
    ];

    if ('speechSynthesis' in window) {
      const voices = window.speechSynthesis.getVoices() || [];
      const twVoices = voices.filter(isTaiwanVoice);
      twVoices.sort((a, b) => {
        const aNat = /natural|online|google/i.test(a.name) ? 0 : 1;
        const bNat = /natural|online|google/i.test(b.name) ? 0 : 1;
        return aNat - bNat;
      });
      twVoices.forEach((v, idx) => {
        options.push({
          value: `tts:${v.voiceURI}`,
          label: formatFunVoiceName(v, idx)
        });
      });
    }

    audioVoiceModel.innerHTML = options.map(o => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`).join('');
    if (options.some(o => o.value === prev)) {
      audioVoiceModel.value = prev;
    } else {
      audioVoiceModel.value = 'preset_mp3';
      state.audio.voiceModel = 'preset_mp3';
    }
  }

  populateVoiceModels();
  if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = populateVoiceModels;
  }

  function cleanSpeechText(str) {
    return String(str || '')
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/\|/g, '，')
      .replace(/[:：\-]{2,}/g, ' ')
      .replace(/[•●◆]/g, '。')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function getSegmentSpeechText(caseId, segId) {
    const c = cases.find(x => x.id === caseId);
    if (!c) return '';
    if (segId === 'intro') {
      const tl = (c.timeline || []).map(t => `${t.time}，${t.event}`).join('。');
      return cleanSpeechText(`${c.title}。病人簡介：${c.patientBrief}。主訴：${c.chiefComplaint}。摘要：${c.plainSummary}。病程時間軸：${tl}`);
    }
    if (segId.startsWith('kp_')) {
      const key = segId.replace('kp_', '');
      return cleanSpeechText((c.keyPoints?.[key] || []).join('。'));
    }
    if (segId.startsWith('exam_')) {
      const idx = parseInt(segId.replace('exam_', ''), 10);
      const ep = c.examPoints?.[idx];
      if (!ep) return '';
      return cleanSpeechText(`${ep.title}。${ep.detail}。解答：${ep.answer || ''}`);
    }
    return '';
  }

  function stopTTS() {
    state.audio.ttsUtterance = null;
    state.audio.ttsPaused = false;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  function playSegment(caseId, segIdOrIndex) {
    const list = audioManifest[caseId] || [];
    if (!list.length) return;
    let idx = typeof segIdOrIndex === 'number'
      ? segIdOrIndex
      : list.findIndex(s => s.segId === segIdOrIndex);
    if (idx < 0) idx = 0;

    state.audio.caseId = caseId;
    state.audio.segIndex = idx;
    const seg = list[idx];
    const c = cases.find(x => x.id === caseId);

    // Ensure the UI is showing the case/section being spoken so the page follows along
    let needRender = false;
    if (state.searchQuery.trim().length > 0) {
      state.searchQuery = '';
      searchInput.value = '';
      clearSearchBtn.classList.add('hidden');
      state.mode = 'cases';
      needRender = true;
    }
    if (state.mode === 'exam' && !seg.segId.startsWith('exam_')) {
      state.mode = 'cases';
      needRender = true;
    }
    if (state.mode === 'cases') {
      if (state.activeCaseId !== caseId) {
        state.activeCaseId = caseId;
        state.activeKpTab = 'all';
        needRender = true;
      } else if (seg.segId.startsWith('kp_') && state.activeKpTab !== 'all' && state.activeKpTab !== seg.segId.replace('kp_', '')) {
        state.activeKpTab = 'all';
        needRender = true;
      }
    }

    audioBar.classList.remove('hidden');
    document.body.classList.add('has-audio-bar');
    audioTrackTitle.textContent = `${c ? c.volLabel : caseId} · ${seg.label}`;

    const isTTS = state.audio.voiceModel.startsWith('tts:') && 'speechSynthesis' in window;
    const modelLabel = audioVoiceModel?.selectedOptions?.[0]?.textContent || 'AI 語音';
    audioTrackSub.textContent = `第 ${idx + 1} / ${list.length} 段 · ${modelLabel}（${state.audio.continuous ? '播完會自動接下一段' : '單段重複模式'}）`;

    if (isTTS) {
      tutorAudio.pause();
      stopTTS();
      const text = getSegmentSpeechText(caseId, seg.segId) || seg.label;
      const utter = new SpeechSynthesisUtterance(text);
      const targetURI = state.audio.voiceModel.slice(4);
      const voice = (window.speechSynthesis.getVoices() || []).find(v => v.voiceURI === targetURI);
      if (voice) utter.voice = voice;
      utter.lang = voice?.lang || 'zh-TW';
      utter.rate = state.audio.speed;

      audioCurTime.textContent = 'TTS';
      audioDurTime.textContent = '朗讀中';
      audioSeek.value = 0;

      utter.onend = () => {
        if (state.audio.ttsUtterance !== utter) return;
        if (state.audio.continuous) {
          if (state.audio.segIndex < list.length - 1) {
            playSegment(state.audio.caseId, state.audio.segIndex + 1);
          } else {
            state.audio.isPlaying = false;
            audioTrackSub.textContent = '🎉 本堂課語音導讀已全部播放完畢！';
            updateAudioUI();
          }
        } else {
          playSegment(state.audio.caseId, state.audio.segIndex);
        }
      };

      state.audio.ttsUtterance = utter;
      state.audio.isPlaying = true;
      window.speechSynthesis.speak(utter);
    } else {
      stopTTS();
      if (tutorAudio.getAttribute('data-src') !== seg.file) {
        tutorAudio.src = `${seg.file}?v=202612222216`;
        tutorAudio.setAttribute('data-src', seg.file);
      }
      tutorAudio.playbackRate = state.audio.speed;
      tutorAudio.play().then(() => {
        state.audio.isPlaying = true;
        updateAudioUI();
      }).catch(() => {
        state.audio.isPlaying = false;
        updateAudioUI();
      });
    }

    if (needRender) {
      render();
    } else {
      updateAudioUI();
    }
    scrollToPlayingSegment(caseId, seg.segId);
  }

  function isSegPlaying(caseId, segId) {
    if (state.audio.caseId !== caseId) return false;
    const list = audioManifest[caseId] || [];
    const cur = list[state.audio.segIndex];
    return cur && cur.segId === segId;
  }

  function updateAudioUI() {
    audioPlayBtn.textContent = state.audio.isPlaying ? '⏸' : '▶';
    audioContBtn.classList.toggle('active', state.audio.continuous);
    audioContBtn.textContent = state.audio.continuous ? '🔁 連續往下講' : '🔂 單段重複';

    document.querySelectorAll('[data-speak-seg]').forEach(btn => {
      const active = isSegPlaying(btn.dataset.speakCase, btn.dataset.speakSeg);
      btn.classList.toggle('playing-now', active);
    });
    document.querySelectorAll('[data-concept-seg]').forEach(el => {
      const active = isSegPlaying(el.dataset.conceptCase, el.dataset.conceptSeg);
      el.classList.toggle('concept-playing', active);
    });
  }

  audioPlayBtn.addEventListener('click', () => {
    const isTTS = state.audio.voiceModel.startsWith('tts:') && 'speechSynthesis' in window;
    if (isTTS) {
      if (!state.audio.caseId) return;
      if (state.audio.isPlaying) {
        window.speechSynthesis.pause();
        state.audio.isPlaying = false;
        state.audio.ttsPaused = true;
      } else if (state.audio.ttsPaused) {
        window.speechSynthesis.resume();
        state.audio.isPlaying = true;
        state.audio.ttsPaused = false;
      } else {
        playSegment(state.audio.caseId, state.audio.segIndex);
      }
      updateAudioUI();
      return;
    }

    if (!tutorAudio.src) return;
    if (tutorAudio.paused) {
      tutorAudio.play();
      state.audio.isPlaying = true;
    } else {
      tutorAudio.pause();
      state.audio.isPlaying = false;
    }
    updateAudioUI();
    window.CPCAITutor?.decorateAnchors();
  });

  audioPrevBtn.addEventListener('click', () => {
    if (!state.audio.caseId) return;
    if (state.audio.segIndex > 0) {
      playSegment(state.audio.caseId, state.audio.segIndex - 1);
    } else {
      tutorAudio.currentTime = 0;
    }
  });

  audioNextBtn.addEventListener('click', () => {
    if (!state.audio.caseId) return;
    const list = audioManifest[state.audio.caseId] || [];
    if (state.audio.segIndex < list.length - 1) {
      playSegment(state.audio.caseId, state.audio.segIndex + 1);
    }
  });

  audioContBtn.addEventListener('click', () => {
    state.audio.continuous = !state.audio.continuous;
    const list = audioManifest[state.audio.caseId] || [];
    if (list.length) {
      audioTrackSub.textContent = `第 ${state.audio.segIndex + 1} / ${list.length} 段 · 溫柔家教姊姊 AI 語音（${state.audio.continuous ? '播完會自動接下一段' : '單段重複模式'}）`;
    }
    updateAudioUI();
    window.CPCAITutor?.decorateAnchors();
  });

  audioSpeed.addEventListener('change', (e) => {
    state.audio.speed = parseFloat(e.target.value) || 1.0;
    tutorAudio.playbackRate = state.audio.speed;
    if (state.audio.voiceModel.startsWith('tts:') && state.audio.isPlaying && state.audio.caseId) {
      playSegment(state.audio.caseId, state.audio.segIndex);
    }
  });

  audioVoiceModel?.addEventListener('change', (e) => {
    state.audio.voiceModel = e.target.value;
    localStorage.setItem('cpc_voice_model', state.audio.voiceModel);
    if (state.audio.caseId) {
      playSegment(state.audio.caseId, state.audio.segIndex);
    }
  });

  audioCloseBtn.addEventListener('click', () => {
    tutorAudio.pause();
    stopTTS();
    state.audio.isPlaying = false;
    audioBar.classList.add('hidden');
    document.body.classList.remove('has-audio-bar');
    updateAudioUI();
    window.CPCAITutor?.decorateAnchors();
  });

  tutorAudio.addEventListener('timeupdate', () => {
    const dur = tutorAudio.duration || 0;
    audioCurTime.textContent = fmtTime(tutorAudio.currentTime);
    audioDurTime.textContent = fmtTime(dur);
    audioSeek.value = dur ? (tutorAudio.currentTime / dur) * 100 : 0;
  });

  audioSeek.addEventListener('input', () => {
    const dur = tutorAudio.duration || 0;
    if (dur) tutorAudio.currentTime = (parseFloat(audioSeek.value) / 100) * dur;
  });

  tutorAudio.addEventListener('ended', () => {
    const list = audioManifest[state.audio.caseId] || [];
    if (state.audio.continuous) {
      if (state.audio.segIndex < list.length - 1) {
        playSegment(state.audio.caseId, state.audio.segIndex + 1);
      } else {
        state.audio.isPlaying = false;
        audioTrackSub.textContent = '🎉 本堂課語音導讀已全部播放完畢！';
        updateAudioUI();
      }
    } else {
      tutorAudio.currentTime = 0;
      tutorAudio.play();
    }
  });

  function totalExamItems() {
    return cases.reduce((acc, c) => acc + (c.examPoints?.length || 0), 0);
  }

  function updateProgress() {
    const done = cases.filter(c => state.reviewed[c.id]).length;
    progressText.textContent = `${done} / ${cases.length} 堂`;
    progressFill.style.width = `${cases.length ? (done / cases.length) * 100 : 0}%`;
    examTotalBadge.textContent = totalExamItems();
    if (quizTotalBadge) quizTotalBadge.textContent = quizQuestions.length;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatInline(text) {
    let s = escapeHtml(text);
    s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/`(.+?)`/g, '<code>$1</code>');
    s = s.replace(/(https?:\/\/[^\s<]+)/g, '<a class="ext-link" href="$1" target="_blank" rel="noopener">$1</a>');
    if (state.searchQuery.trim().length >= 2) {
      const q = state.searchQuery.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      s = s.replace(new RegExp(`(${q})`, 'gi'), (m, p1, offset, full) => {
        const before = full.slice(0, offset);
        if ((before.match(/</g) || []).length > (before.match(/>/g) || []).length) return m;
        return `<mark>${p1}</mark>`;
      });
    }
    return s;
  }

  function formatRichText(text) {
    const raw = String(text ?? '');
    if (!raw.includes('\n') && !raw.includes('|')) {
      return formatInline(raw);
    }
    const lines = raw.split(/\r?\n/);
    const out = [];
    let i = 0;
    const isTableSep = (line) => /^\s*\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?\s*$/.test(line);
    const splitRow = (line) => {
      let trimmed = line.trim();
      if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
      if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
      return trimmed.split('|').map(c => c.trim());
    };

    while (i < lines.length) {
      if (lines[i].includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        const headers = splitRow(lines[i]);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].includes('|')) {
          rows.push(splitRow(lines[i]));
          i++;
        }
        let html = '<div class="cpc-table-wrap"><table class="cpc-table"><thead><tr>';
        headers.forEach(h => { html += `<th>${formatInline(h)}</th>`; });
        html += '</tr></thead><tbody>';
        rows.forEach(r => {
          html += '<tr>';
          headers.forEach((_, ci) => { html += `<td>${formatInline(r[ci] ?? '')}</td>`; });
          html += '</tr>';
        });
        html += '</tbody></table></div>';
        out.push(html);
      } else {
        const lineHtml = formatInline(lines[i]);
        if (out.length > 0 && !out[out.length - 1].endsWith('</div>')) {
          out.push('<br>' + lineHtml);
        } else {
          out.push(lineHtml);
        }
        i++;
      }
    }
    return out.join('');
  }

  function speakBtnHtml(caseId, segId, label = '🎧 聽姊姊講這段') {
    const list = audioManifest[caseId] || [];
    if (!list.some(s => s.segId === segId)) return '';
    const active = isSegPlaying(caseId, segId);
    return `<button class="speak-btn ${active ? 'playing-now' : ''}" data-speak-case="${caseId}" data-speak-seg="${segId}">${label}</button>`;
  }

  function renderSidebar() {
    caseListEl.innerHTML = cases.map(c => {
      const isActive = state.mode === 'cases' && !state.searchQuery && state.activeCaseId === c.id;
      const isDone = !!state.reviewed[c.id];
      return `
        <button class="case-item ${isActive ? 'active' : ''}" data-case-id="${c.id}">
          <div class="case-item-top">
            <span class="case-vol">${escapeHtml(c.volLabel)} · ${escapeHtml(c.cpcId)}</span>
            <span class="case-check">${isDone ? '✓ 已複習' : `${c.examPoints.length} 考點`}</span>
          </div>
          <div class="case-item-title">${escapeHtml(c.shortTitle)}</div>
          <div class="case-item-sub">${escapeHtml(c.patientBrief)}</div>
        </button>
      `;
    }).join('');

    caseListEl.querySelectorAll('.case-item').forEach(btn => {
      btn.addEventListener('click', () => {
        state.mode = 'cases';
        state.searchQuery = '';
        searchInput.value = '';
        clearSearchBtn.classList.add('hidden');
        state.activeCaseId = btn.dataset.caseId;
        state.activeKpTab = 'all';
        closeMobileSidebar();
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  function renderExamCard(ep, caseObj, idx, targetCaseId, examIdxInCase) {
    const hasAnswer = !!ep.answer;
    const badgeClass = ep.type?.includes('加分') || ep.type?.includes('考題') ? 'bonus' : '';
    const segId = `exam_${examIdxInCase}`;
    const active = isSegPlaying(targetCaseId, segId);
    return `
      <div class="exam-card ${active ? 'concept-playing' : ''}" data-concept-case="${targetCaseId}" data-concept-seg="${segId}" data-note-anchor="${targetCaseId}:exam:${examIdxInCase}" data-note-label="${escapeHtml((caseObj?.volLabel || targetCaseId.toUpperCase()) + ' · 會考重點 #' + (examIdxInCase + 1))}">
        <div class="exam-card-head">
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            <span class="exam-badge ${badgeClass}">${escapeHtml(ep.type || '必考重點')}</span>
            ${caseObj ? `<span class="tag muted">${escapeHtml(caseObj.volLabel)} ${escapeHtml(caseObj.shortTitle)}</span>` : ''}
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span class="exam-source">${escapeHtml(ep.source || '')}</span>
            ${speakBtnHtml(targetCaseId, segId, '🎧 聽這題講解')}
          </div>
        </div>
        <h4 class="exam-title">${formatRichText(ep.title)}</h4>
        <p class="exam-body ${!hasAnswer && state.selfTestMask ? 'maskable' : ''}">${formatRichText(ep.detail)}</p>
        ${hasAnswer ? `
          <div class="exam-answer-wrap">
            <button class="reveal-btn" data-ans-toggle="ans-${idx}">👁️ 顯示 / 隱藏解答與核心解析</button>
            <div id="ans-${idx}" class="exam-answer">
              <strong>解析／答案：</strong>${formatRichText(ep.answer)}
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderCaseView() {
    const idx = cases.findIndex(c => c.id === state.activeCaseId);
    const c = cases[idx] || cases[0];
    if (!c) {
      mainEl.innerHTML = '<div class="card">尚無病例資料</div>';
      return;
    }

    const segList = audioManifest[c.id] || [];
    const kpCategories = [
      { key: 'all', label: '全部重點' },
      { key: 'clinical', label: '🩺 臨床推理與治療' },
      { key: 'imaging', label: '🩻 影像分析' },
      { key: 'pathology', label: '🔬 病理與分子機轉' },
      { key: 'audio', label: '🎙️ 課堂錄音口頭強調' }
    ].filter(cat => cat.key === 'all' || (c.keyPoints[cat.key] && c.keyPoints[cat.key].length > 0));

    const visibleGroups = state.activeKpTab === 'all'
      ? kpCategories.filter(cat => cat.key !== 'all')
      : kpCategories.filter(cat => cat.key === state.activeKpTab);

    const isDone = !!state.reviewed[c.id];
    const prevCase = idx > 0 ? cases[idx - 1] : null;
    const nextCase = idx < cases.length - 1 ? cases[idx + 1] : null;

    mainEl.innerHTML = `
      <section class="card hero-card">
        <div class="hero-meta">
          <span class="tag">${escapeHtml(c.volLabel)}</span>
          <span class="tag blue">${escapeHtml(c.cpcId)}</span>
          <span class="tag amber">🎯 ${c.examPoints.length} 項會考重點</span>
          <span class="tag muted">${c.hasAudio ? '🎙️ 含共筆 + 上課錄音整合' : '📄 依共筆完整整理（本堂無錄音檔）'}</span>
        </div>
        <h2 class="hero-title">${escapeHtml(c.title)}</h2>
        <p style="margin:0;color:var(--text-muted);font-size:13.5px;">授課教師：${escapeHtml(c.lecturers)}</p>

        <div class="patient-strip">
          <div class="patient-stat">
            <div class="stat-label">病人基本資料</div>
            <div class="stat-value">${escapeHtml(c.patientBrief)}</div>
          </div>
          <div class="patient-stat">
            <div class="stat-label">主訴 / 入院原因</div>
            <div class="stat-value">${escapeHtml(c.chiefComplaint)}</div>
          </div>
        </div>

        <div class="dx-box" data-note-anchor="${c.id}:dx" data-note-label="${escapeHtml(c.volLabel)} · 最終診斷">
          <strong>最終診斷：</strong>${formatRichText(c.finalDiagnosis)}
        </div>

        ${segList.length ? `
          <div class="audio-playlist-strip">
            <button class="btn btn-primary" id="playFullLessonBtn" style="padding:6px 14px;font-size:13px;">
              👩‍🏫 從頭播到尾（完整語音導讀 · ${segList.length} 段）
            </button>
            ${segList.map(s => speakBtnHtml(c.id, s.segId, s.label)).join('')}
          </div>
        ` : ''}
      </section>

      <section class="card ${isSegPlaying(c.id, 'intro') ? 'concept-playing' : ''}" data-concept-case="${c.id}" data-concept-seg="intro">
        <div class="section-header">
          <h3 class="section-title">📋 一、病人病史簡介（簡短好理解）</h3>
          ${speakBtnHtml(c.id, 'intro', '🎧 聽病史簡介（並繼續往下講）')}
        </div>
        <p class="summary-lead" data-note-anchor="${c.id}:intro" data-note-label="${escapeHtml(c.volLabel)} · 病史簡介">${formatRichText(c.plainSummary)}</p>
        <div class="timeline">
          ${c.timeline.map(t => `
            <div class="tl-item">
              <div class="tl-date">${escapeHtml(t.time)}</div>
              <p class="tl-text">${formatRichText(t.event)}</p>
            </div>
          `).join('')}
        </div>
      </section>

      <section class="card">
        <div class="section-header">
          <h3 class="section-title">💡 二、上課重點與老師強調部分</h3>
        </div>
        <div class="subtabs">
          ${kpCategories.map(cat => `
            <button class="subtab-btn ${state.activeKpTab === cat.key ? 'active' : ''}" data-kp-tab="${cat.key}">
              ${cat.label}
            </button>
          `).join('')}
        </div>
        <div class="kp-grid">
          ${visibleGroups.map(cat => {
            const segId = `kp_${cat.key}`;
            const active = isSegPlaying(c.id, segId);
            return `
              <div class="kp-block ${active ? 'concept-playing' : ''}" data-concept-case="${c.id}" data-concept-seg="${segId}">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
                  <h4 style="margin:0;">${cat.label}</h4>
                  ${speakBtnHtml(c.id, segId, '🎧 聽這段概念（並繼續往下講）')}
                </div>
                <ul>
                  ${(c.keyPoints[cat.key] || []).map((item, liIdx) => `<li data-note-anchor="${c.id}:kp:${cat.key}:${liIdx}" data-note-label="${escapeHtml(c.volLabel)} · ${escapeHtml(cat.label)}">${formatRichText(item)}</li>`).join('')}
                </ul>
                ${((cat.key === 'imaging' && Array.isArray(c.imagingSlides) && c.imagingSlides.length) || (cat.key === 'pathology' && Array.isArray(c.pathologySlides) && c.pathologySlides.length)) ? (() => {
                  const slideGroup = cat.key === 'imaging' ? 'imaging' : 'pathology';
                  const slidesArr = slideGroup === 'imaging' ? c.imagingSlides : c.pathologySlides;
                  const galleryTitle = slideGroup === 'imaging'
                    ? '🩻 影像判讀圖解實戰（搭配上方語音邊聽邊看圖）'
                    : '🔬 病理切片圖解實戰（搭配上方語音邊聽邊看圖）';
                  return `
                  <div class="slides-showcase">
                    <div class="slides-showcase-header">
                      <span class="slides-showcase-title">${galleryTitle}</span>
                      <span class="slides-showcase-hint">點擊圖片可放大檢視</span>
                    </div>
                    <div class="slides-grid">
                      ${slidesArr.map((s, idx) => `
                        <figure class="slide-card" style="margin:0;">
                          <div class="slide-thumb-wrap" data-slide-group="${slideGroup}" data-slide-open="${idx}">
                            <img src="${escapeHtml(s.file)}" alt="${escapeHtml(s.title)}" loading="lazy" />
                            <span class="slide-zoom-badge">🔍 放大</span>
                          </div>
                          <figcaption class="slide-body">
                            <h5 class="slide-title">${escapeHtml(s.title)}</h5>
                            <p class="slide-caption">${formatRichText(s.caption)}</p>
                          </figcaption>
                        </figure>
                      `).join('')}
                    </div>
                  </div>
                `;
                })() : ''}
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <section class="card exam-section">
        <div class="section-header">
          <h3 class="section-title">🎯 三、本堂「老師說會考」專區</h3>
          <button class="btn" id="jumpAllExamBtn">查看全學期 7 堂會考總覽 →</button>
        </div>
        <div class="exam-list">
          ${c.examPoints.map((ep, i) => renderExamCard(ep, null, `case-${c.id}-${i}`, c.id, i)).join('')}
        </div>
      </section>

      <section class="card case-footer">
        <div style="display:flex;gap:8px;">
          <button class="btn" id="prevCaseBtn" ${!prevCase ? 'disabled' : ''}>← ${prevCase ? prevCase.volLabel : '第一堂'}</button>
          <button class="btn" id="nextCaseBtn" ${!nextCase ? 'disabled' : ''}>${nextCase ? nextCase.volLabel : '最後一堂'} →</button>
        </div>
        <button class="btn ${isDone ? 'btn-success' : 'btn-primary'}" id="toggleReviewedBtn">
          ${isDone ? '✓ 本堂已複習（點擊取消）' : '標記本堂為已複習'}
        </button>
      </section>
    `;

    document.getElementById('playFullLessonBtn')?.addEventListener('click', () => {
      playSegment(c.id, 0);
    });

    mainEl.querySelectorAll('[data-kp-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeKpTab = btn.dataset.kpTab;
        renderCaseView();
      });
    });

    bindSpeakButtons();
    bindExamToggles();
    bindSlideCards(c);

    document.getElementById('jumpAllExamBtn')?.addEventListener('click', () => {
      state.mode = 'exam';
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    document.getElementById('prevCaseBtn')?.addEventListener('click', () => {
      if (prevCase) {
        state.activeCaseId = prevCase.id;
        state.activeKpTab = 'all';
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

    document.getElementById('nextCaseBtn')?.addEventListener('click', () => {
      if (nextCase) {
        state.activeCaseId = nextCase.id;
        state.activeKpTab = 'all';
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

    document.getElementById('toggleReviewedBtn')?.addEventListener('click', () => {
      state.reviewed[c.id] = !state.reviewed[c.id];
      localStorage.setItem('cpc_reviewed', JSON.stringify(state.reviewed));
      updateProgress();
      renderSidebar();
      renderCaseView();
    });
  }

  function renderExamView() {
    const items = [];
    cases.forEach(c => {
      if (state.examFilterVol !== 'all' && c.id !== state.examFilterVol) return;
      c.examPoints.forEach((ep, i) => {
        items.push({ ep, c, idx: `all-${c.id}-${i}`, examIdx: i });
      });
    });

    mainEl.innerHTML = `
      <section class="card hero-card" style="border-left-color: var(--exam-border);">
        <div class="hero-meta">
          <span class="tag amber">🎯 全學期高頻考點彙整</span>
          <span class="tag muted">共 ${items.length} 項</span>
        </div>
        <h2 class="hero-title">老師說會考專區（Vol.1–Vol.7 總整理）</h2>
        <p style="margin:0 0 14px;color:var(--text-muted);font-size:14px;">
          整合共筆「★ 標記、考題連結、內專考古題、加分題」與課堂錄音中老師明確提醒「會考／國考考到爛／記得」的核心內容，每題皆可點選 AI 家教姊姊語音講解。
        </p>
        <div class="filter-bar">
          <button class="subtab-btn ${state.examFilterVol === 'all' ? 'active' : ''}" data-vol-filter="all">全部 7 堂</button>
          ${cases.map(c => `
            <button class="subtab-btn ${state.examFilterVol === c.id ? 'active' : ''}" data-vol-filter="${c.id}">
              ${escapeHtml(c.volLabel)} (${c.examPoints.length})
            </button>
          `).join('')}
          <button class="btn" id="maskToggleBtn" style="margin-left:auto;">
            ${state.selfTestMask ? '🔓 關閉遮罩自測' : '🙈 開啟遮罩自測模式'}
          </button>
        </div>
      </section>

      <section class="exam-list ${state.selfTestMask ? 'blur-masked' : ''}">
        ${items.map(item => renderExamCard(item.ep, item.c, item.idx, item.c.id, item.examIdx)).join('')}
      </section>
    `;

    mainEl.querySelectorAll('[data-vol-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.examFilterVol = btn.dataset.volFilter;
        renderExamView();
      });
    });

    document.getElementById('maskToggleBtn')?.addEventListener('click', () => {
      state.selfTestMask = !state.selfTestMask;
      renderExamView();
    });

    bindSpeakButtons();
    bindExamToggles();
    window.CPCAITutor?.decorateAnchors();
  }

  function saveQuizAnswers() {
    localStorage.setItem('cpc_quiz_answers', JSON.stringify(state.quiz.answers));
  }

  function pickRandomQuizIds(pool, count = 20) {
    const highYield = pool.filter(q => !q.lowYield);
    const sourcePool = highYield.length >= count ? highYield : pool;
    const arr = sourcePool.map(q => q.id);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.slice(0, count);
  }

  function renderQuizCardHtml(q, displayNum) {
    const ans = state.quiz.answers[q.id];
    const answered = Boolean(ans);
    const letters = ['A', 'B', 'C', 'D'];

    return `
      <article class="card quiz-card ${answered ? (ans.isCorrect ? 'quiz-answered-correct' : 'quiz-answered-wrong') : ''}" data-quiz-id="${q.id}" data-note-anchor="${q.volId}:quiz:${q.id}" data-note-label="${escapeHtml(q.volLabel)} · 題庫 ${escapeHtml(q.category)}">
        <div class="quiz-card-head">
          <div class="quiz-card-meta">
            <span class="quiz-num">Q${displayNum}</span>
            <span class="tag primary">${escapeHtml(q.volLabel)}</span>
            <span class="tag amber">${escapeHtml(q.category)}</span>
          </div>
          <span class="exam-source">${escapeHtml(q.source || '')}</span>
        </div>

        <h4 class="quiz-question">${formatRichText(q.question)}</h4>

        <div class="quiz-options">
          ${q.options.map((opt, idx) => {
            let cls = 'quiz-option';
            if (answered) {
              if (idx === q.answerIndex) cls += ' correct';
              else if (idx === ans.selected) cls += ' wrong';
              else cls += ' dimmed';
            }
            return `
              <button type="button" class="${cls}" data-quiz-opt="${idx}" ${answered ? 'disabled' : ''}>
                <span class="quiz-opt-letter">${letters[idx]}</span>
                <span class="quiz-opt-text">${formatRichText(opt)}</span>
              </button>
            `;
          }).join('')}
        </div>

        ${answered ? `
          <div class="quiz-explanation">
            <div class="quiz-exp-head">
              <span class="quiz-result-badge ${ans.isCorrect ? 'ok' : 'err'}">
                ${ans.isCorrect ? '✅ 答對了！' : `❌ 答錯了，正確答案為 (${letters[q.answerIndex]})`}
              </span>
              <button type="button" class="btn quiz-retry-btn" data-quiz-retry="${q.id}">🔄 重做此題</button>
            </div>
            <div class="quiz-exp-body">${formatRichText(q.explanation)}</div>
          </div>
        ` : ''}
      </article>
    `;
  }

  function renderQuizView() {
    const volPool = state.quiz.filterVol === 'all'
      ? quizQuestions
      : quizQuestions.filter(q => q.volId === state.quiz.filterVol);

    const wrongCountAll = quizQuestions.filter(q => state.quiz.answers[q.id] && !state.quiz.answers[q.id].isCorrect).length;
    const answeredCountAll = Object.keys(state.quiz.answers).length;
    const correctCountAll = Object.values(state.quiz.answers).filter(a => a.isCorrect).length;
    const accuracyAll = answeredCountAll ? Math.round((correctCountAll / answeredCountAll) * 100) : 0;

    let filtered = volPool.filter(q => {
      const a = state.quiz.answers[q.id];
      if (state.quiz.filterStatus === 'unanswered') return !a;
      if (state.quiz.filterStatus === 'wrong') return a && !a.isCorrect;
      return true;
    });

    if (state.quiz.orderMode === 'random20') {
      if (!state.quiz.randomIds.length) {
        state.quiz.randomIds = pickRandomQuizIds(filtered, 20);
      }
      const idSet = new Set(state.quiz.randomIds);
      const mapById = new Map(filtered.map(q => [q.id, q]));
      filtered = state.quiz.randomIds.map(id => mapById.get(id)).filter(Boolean);
      if (filtered.length === 0 && idSet.size > 0) {
        state.quiz.randomIds = [];
      }
    }

    mainEl.innerHTML = `
      <section class="card hero-card quiz-hero">
        <div class="hero-meta">
          <span class="tag primary">📝 全學期考點模擬題庫</span>
          <span class="tag muted">共 ${quizQuestions.length} 題（100% 涵蓋 Vol.1–7 所有考點）</span>
        </div>
        <h2 class="hero-title">CPC 考點題庫練習（Vol.1–Vol.7）</h2>
        <p style="margin:0 0 14px;color:var(--text-muted);font-size:14px;">
          針對「老師說會考專區」全部 7 堂課考點編製單選題，點擊選項即刻批改並顯示詳解與口訣，作答紀錄與錯題會自動儲存在瀏覽器中。
        </p>

        <div class="quiz-stats-grid">
          <div class="quiz-stat-box">
            <span class="quiz-stat-label">題庫總題數</span>
            <strong class="quiz-stat-val">${quizQuestions.length}</strong>
          </div>
          <div class="quiz-stat-box">
            <span class="quiz-stat-label">已作答</span>
            <strong class="quiz-stat-val">${answeredCountAll}</strong>
          </div>
          <div class="quiz-stat-box">
            <span class="quiz-stat-label">答對題數</span>
            <strong class="quiz-stat-val" style="color:var(--success);">${correctCountAll}</strong>
          </div>
          <div class="quiz-stat-box">
            <span class="quiz-stat-label">累計正確率</span>
            <strong class="quiz-stat-val" style="color:var(--primary);">${accuracyAll}%</strong>
          </div>
        </div>

        <div class="filter-bar" style="margin-bottom:10px;">
          <button class="subtab-btn ${state.quiz.filterVol === 'all' ? 'active' : ''}" data-quiz-vol="all">
            全部 7 堂 (${quizQuestions.length})
          </button>
          ${cases.map(c => {
            const cnt = quizQuestions.filter(q => q.volId === c.id).length;
            return `
              <button class="subtab-btn ${state.quiz.filterVol === c.id ? 'active' : ''}" data-quiz-vol="${c.id}">
                ${escapeHtml(c.volLabel)} (${cnt})
              </button>
            `;
          }).join('')}
        </div>

        <div class="filter-bar">
          <button class="subtab-btn ${state.quiz.filterStatus === 'all' ? 'active' : ''}" data-quiz-status="all">全部題目</button>
          <button class="subtab-btn ${state.quiz.filterStatus === 'unanswered' ? 'active' : ''}" data-quiz-status="unanswered">尚未作答</button>
          <button class="subtab-btn ${state.quiz.filterStatus === 'wrong' ? 'active' : ''}" data-quiz-status="wrong">
            錯題複習 (${wrongCountAll})
          </button>

          <button class="btn ${state.quiz.orderMode === 'random20' ? 'btn-primary' : ''}" id="quizRandomBtn" style="margin-left:auto;">
            ${state.quiz.orderMode === 'random20' ? '🎲 重新抽 20 題' : '🎲 隨機抽 20 題'}
          </button>
          ${state.quiz.orderMode === 'random20' ? `
            <button class="btn" id="quizSeqBtn">📋 回到依序全部</button>
          ` : ''}
          ${answeredCountAll > 0 ? `
            <button class="btn" id="quizResetBtn">🔄 重置作答紀錄</button>
          ` : ''}
        </div>
      </section>

      <section class="quiz-list">
        ${filtered.length === 0 ? `
          <div class="card" style="text-align:center;padding:32px;color:var(--text-muted);">
            目前篩選條件下沒有題目（${state.quiz.filterStatus === 'wrong' ? '太棒了！目前沒有錯題 🎉' : '請切換其他篩選條件'}）。
          </div>
        ` : filtered.map((q, i) => renderQuizCardHtml(q, i + 1)).join('')}
      </section>
    `;

    mainEl.querySelectorAll('[data-quiz-vol]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.quiz.filterVol = btn.dataset.quizVol;
        state.quiz.randomIds = [];
        renderQuizView();
      });
    });

    mainEl.querySelectorAll('[data-quiz-status]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.quiz.filterStatus = btn.dataset.quizStatus;
        state.quiz.randomIds = [];
        renderQuizView();
      });
    });

    document.getElementById('quizRandomBtn')?.addEventListener('click', () => {
      state.quiz.orderMode = 'random20';
      state.quiz.randomIds = pickRandomQuizIds(volPool.filter(q => {
        const a = state.quiz.answers[q.id];
        if (state.quiz.filterStatus === 'unanswered') return !a;
        if (state.quiz.filterStatus === 'wrong') return a && !a.isCorrect;
        return true;
      }), 20);
      renderQuizView();
    });

    document.getElementById('quizSeqBtn')?.addEventListener('click', () => {
      state.quiz.orderMode = 'sequential';
      state.quiz.randomIds = [];
      renderQuizView();
    });

    document.getElementById('quizResetBtn')?.addEventListener('click', () => {
      state.quiz.answers = {};
      saveQuizAnswers();
      renderQuizView();
    });

    bindQuizCardEvents();
    window.CPCAITutor?.decorateAnchors();
  }

  function bindQuizCardEvents() {
    mainEl.querySelectorAll('.quiz-card').forEach(card => {
      const qId = card.dataset.quizId;
      const q = quizQuestions.find(x => x.id === qId);
      if (!q) return;

      card.querySelectorAll('[data-quiz-opt]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (state.quiz.answers[qId]) return;
          const selected = Number(btn.dataset.quizOpt);
          state.quiz.answers[qId] = {
            selected,
            isCorrect: selected === q.answerIndex
          };
          saveQuizAnswers();
          const scrollY = window.scrollY;
          renderQuizView();
          window.scrollTo(0, scrollY);
        });
      });

      card.querySelector('[data-quiz-retry]')?.addEventListener('click', () => {
        delete state.quiz.answers[qId];
        saveQuizAnswers();
        const scrollY = window.scrollY;
        renderQuizView();
        window.scrollTo(0, scrollY);
      });
    });
  }

  function renderSearchResults() {
    const q = state.searchQuery.trim().toLowerCase();
    const matches = [];

    cases.forEach(c => {
      const hits = [];
      if ((c.title + c.finalDiagnosis + c.plainSummary + c.patientBrief).toLowerCase().includes(q)) {
        hits.push({ kind: '病史／診斷', text: c.plainSummary });
      }
      c.timeline.forEach(t => {
        if ((t.time + t.event).toLowerCase().includes(q)) {
          hits.push({ kind: `時間軸 (${t.time})`, text: t.event });
        }
      });
      Object.entries(c.keyPoints).forEach(([k, arr]) => {
        arr.forEach(line => {
          if (line.toLowerCase().includes(q)) {
            hits.push({ kind: `上課重點 (${k})`, text: line });
          }
        });
      });
      c.examPoints.forEach(ep => {
        if ((ep.title + ep.detail + (ep.answer || '')).toLowerCase().includes(q)) {
          hits.push({ kind: '🎯 會考專區', text: `${ep.title} — ${ep.detail}` });
        }
      });
      quizQuestions.filter(qz => qz.volId === c.id).forEach(qz => {
        if ((qz.category + qz.question + qz.options.join(' ') + qz.explanation).toLowerCase().includes(q)) {
          hits.push({ kind: '📝 考點題庫', text: `${qz.category}：${qz.question}` });
        }
      });

      if (hits.length > 0) matches.push({ c, hits });
    });

    mainEl.innerHTML = `
      <section class="card">
        <div class="section-header">
          <h2 class="section-title">🔍 搜尋結果：「${escapeHtml(state.searchQuery)}」</h2>
          <span class="tag muted">找到 ${matches.length} 堂課相符</span>
        </div>
        ${matches.length === 0 ? '<p>找不到符合的關鍵字，請試試其他詞彙（例如：BTK、VEGF-D、lemon、TTF-1、IABP、Warburg）。</p>' : ''}
        <div style="display:flex;flex-direction:column;gap:14px;">
          ${matches.map(m => `
            <div class="kp-block">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
                <h4 style="margin:0;">${escapeHtml(m.c.volLabel)} · ${escapeHtml(m.c.title)}</h4>
                <button class="btn btn-primary" data-goto-case="${m.c.id}" style="padding:5px 12px;font-size:12.5px;">前往該堂 →</button>
              </div>
              <ul>
                ${m.hits.slice(0, 6).map(h => `<li><strong>[${escapeHtml(h.kind)}]</strong> ${formatRichText(h.text)}</li>`).join('')}
              </ul>
            </div>
          `).join('')}
        </div>
      </section>
    `;

    mainEl.querySelectorAll('[data-goto-case]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.mode = 'cases';
        state.activeCaseId = btn.dataset.gotoCase;
        state.searchQuery = '';
        searchInput.value = '';
        clearSearchBtn.classList.add('hidden');
        render();
      });
    });
  }

  function bindSpeakButtons() {
    mainEl.querySelectorAll('[data-speak-seg]').forEach(btn => {
      btn.addEventListener('click', () => {
        playSegment(btn.dataset.speakCase, btn.dataset.speakSeg);
      });
    });
  }

  function bindExamToggles() {
    mainEl.querySelectorAll('[data-ans-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.ansToggle);
        if (!target) return;
        if (state.selfTestMask) {
          target.classList.toggle('unblurred');
        } else {
          target.classList.toggle('hidden');
        }
      });
    });
    mainEl.querySelectorAll('.maskable').forEach(el => {
      el.addEventListener('click', () => el.classList.toggle('unblurred'));
    });
  }

  function openMobileSidebar() {
    sidebar.classList.add('open');
    backdrop.classList.remove('hidden');
  }
  function closeMobileSidebar() {
    sidebar.classList.remove('open');
    backdrop.classList.add('hidden');
  }

  function render() {
    navCasesBtn.classList.toggle('active', state.mode === 'cases' && !state.searchQuery);
    navExamBtn.classList.toggle('active', state.mode === 'exam' && !state.searchQuery);
    if (navQuizBtn) navQuizBtn.classList.toggle('active', state.mode === 'quiz' && !state.searchQuery);
    updateProgress();
    renderSidebar();

    if (state.searchQuery.trim().length > 0) {
      renderSearchResults();
    } else if (state.mode === 'exam') {
      renderExamView();
    } else if (state.mode === 'quiz') {
      renderQuizView();
    } else {
      renderCaseView();
    }
    updateAudioUI();
    window.CPCAITutor?.decorateAnchors();
  }

  // Events
  navCasesBtn.addEventListener('click', () => {
    state.mode = 'cases';
    state.searchQuery = '';
    searchInput.value = '';
    clearSearchBtn.classList.add('hidden');
    render();
  });

  navExamBtn.addEventListener('click', () => {
    state.mode = 'exam';
    state.searchQuery = '';
    searchInput.value = '';
    clearSearchBtn.classList.add('hidden');
    render();
  });

  navQuizBtn?.addEventListener('click', () => {
    state.mode = 'quiz';
    state.searchQuery = '';
    searchInput.value = '';
    clearSearchBtn.classList.add('hidden');
    render();
  });

  searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    clearSearchBtn.classList.toggle('hidden', !state.searchQuery);
    render();
  });

  clearSearchBtn.addEventListener('click', () => {
    state.searchQuery = '';
    searchInput.value = '';
    clearSearchBtn.classList.add('hidden');
    render();
  });

  themeToggle.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme(state.theme);
  });

  menuToggle.addEventListener('click', openMobileSidebar);
  backdrop.addEventListener('click', closeMobileSidebar);

  const lightboxEl = document.getElementById('slideLightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxTitle = document.getElementById('lightboxTitle');
  const lightboxCaption = document.getElementById('lightboxCaption');
  const lightboxCloseBtn = document.getElementById('lightboxCloseBtn');

  function openSlideLightbox(slide) {
    if (!lightboxEl || !slide) return;
    lightboxImg.src = slide.file;
    lightboxImg.alt = slide.title;
    lightboxTitle.textContent = slide.title;
    lightboxCaption.innerHTML = formatRichText(slide.caption);
    lightboxEl.classList.remove('hidden');
  }

  function closeSlideLightbox() {
    if (!lightboxEl) return;
    lightboxEl.classList.add('hidden');
    lightboxImg.src = '';
  }

  function bindSlideCards(c) {
    mainEl.querySelectorAll('[data-slide-open]').forEach(el => {
      el.addEventListener('click', () => {
        const group = el.dataset.slideGroup === 'imaging' ? (c.imagingSlides || []) : (c.pathologySlides || []);
        const idx = Number(el.dataset.slideOpen);
        openSlideLightbox(group[idx]);
      });
    });
  }

  lightboxCloseBtn?.addEventListener('click', closeSlideLightbox);
  lightboxEl?.addEventListener('click', (e) => {
    if (e.target === lightboxEl) closeSlideLightbox();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && lightboxEl && !lightboxEl.classList.contains('hidden')) {
      closeSlideLightbox();
    }
  });

  render();
})();
