(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const emit = (type, detail) => document.dispatchEvent(new CustomEvent('maqalid:' + type, { detail }));
  const listen = (type, callback) => document.addEventListener('maqalid:' + type, ({ detail }) => callback(detail));
  const SESSION_KEY = 'maqalid_sessions_v1';
  const API_KEY = 'maqalid_api_config';
  const PREFS_KEY = 'maqalid_preferences_v1';
  const DAY = 86_400_000;
  const SCHEMA = 2;
  const RETENTION_PROMPT = $('retention-intro').textContent;
  const titles = ['الترحيب', 'التهيئة والتركيز', 'مَرمى البَصيرَة', 'أين ومتى نستخدم حلقة التكرار؟', 'عِش الحاجة واقدح الفكرة', 'المسرح البصري للذاكرة', 'الجسر اللغوي ثلاثي الطبقات', 'المناظرة العلمية والإفادة', 'مسألة النقل والسيادة الكاملة'];
  const cards = [...document.querySelectorAll('[data-card]')];
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const number = new Intl.NumberFormat('ar-u-nu-arab', { useGrouping: false });
  const dates = new Intl.DateTimeFormat('ar', { dateStyle: 'medium', timeStyle: 'short' });
  const weakLabels = { init: 'البداية', condition: 'شرط الاستمرار', increment: 'مقدار الزيادة', trace: 'تتبّع التنفيذ' };
  const ideaChoices = {
    init: { value: 'zero-first', feedback: 'راجع قيمة المجموع قبل إضافة أي ثمن، وحدّد الغرض الذي تبدأ به.' },
    condition: { value: 'including-fourth', feedback: 'راجع متى تتوقّف حتى تحسب ثمن جميع الأغراض الأربعة.' },
    increment: { value: 'next-item', feedback: 'فرّق بين رقم الغرض وثمنه؛ ما التغيير اللازم للوصول إلى الغرض التالي؟' },
    body: { value: 'add-price', feedback: 'اختر عملًا يحتفظ بأثمان الأغراض السابقة في المجموع.' }
  };
  const speeches = [
    '', 'اختر اسمًا مستعارًا، وحدّد نيتك ومدة الجلسة. يمكنك تشغيل التركيز من هنا.',
    'أجب عن سؤالين: من أين يبدأ العدّ، وما القيم التي يزورها عندما تزيد الخطوة؟',
    'اختر حلقة العدّ عندما تعرف عدد المرات أو نطاقها. إذا كان التوقف مرهونًا بحدث وعدد المحاولات مجهول، فالتكرار المشروط مناسب.',
    'فاتورة أربعة أغراض. المجموع يبدأ من صفر. أضف عشرة ريالات لكل غرض، وتوقّف بعد الرابع. اختر بطاقة لكل جزء من منطق الفاتورة.',
    'راقب رقم الغرض والمجموع. قبل حساب الغرض الرابع، توقّع قيمة المجموع التالية.',
    'اقرأ المنطق العربي أولًا، ثم اربط خطواته بعناصر الحلقة في القاموس، ثم اختبر برنامجك.',
    'اقرأ الحُجّة واختر الردّ عليها، ثم افحص شرط الاستمرار بعد كل تحديث للعدّاد التنازلي.',
    'يزيد مبلغ الادّخار كلّ شهر. سجّل المجموع النهائي وقيمة العدّاد عند فشل شرط الاستمرار.'
  ];
  const debates = {
    init: { prompt: 'يقول زميلك: قد أترك المجموع بلا قيمة بداية، فالحاسوب سيبدأ من الصفر تلقائيًا.', head: 'int total;', loop: 'int i = 1; i <= 4; i++', work: 'total += 10;', correct: 1, options: ['العداد وحده يجب أن يبدأ من صفر.', 'المجموع المحلي بلا تهيئة، وقراءة قيمته غير صالحة. ابدأه بصفر.', 'الحلقة تعيد تهيئة المجموع قبل كل دورة.'] },
    condition: { prompt: 'يقول زميلك: ستضيف هذه الحلقة ثمن الأغراض الأربعة؛ فحدّها ٤.', head: 'int total = 0;', loop: 'int i = 1; i < 4; i++', work: 'total += 10;', correct: 0, options: ['يتوقف التنفيذ عند ٤ قبل جمع ثمنه، فيظهر ٣٠. اجعل الشرط يشمل ٤.', 'تدخل الحلقة عند ٤ لأن العدّاد يبدأ من ١.', 'يكفي أن نزيد المجموع قبل طباعة الناتج.'] },
    increment: { prompt: 'يقول زميلك: زيادة العدّاد اثنين تجعل الحساب أسرع مع جمع ثمن الأغراض الأربعة.', head: 'int total = 0;', loop: 'int i = 1; i <= 4; i += 2', work: 'total += 10;', correct: 2, options: ['الحلقة ستزور كل الأغراض، وستطبع ٤٠.', 'تعالج الحلقة الغرضين ٢ و٤، والمجموع ٢٠.', 'تزور الحلقة ١ و٣ فقط، فيكون المجموع ٢٠. زد العدّاد واحدًا لمعالجة كل غرض.'] },
    enrichment: { prompt: 'يقول زميلك: سينتهي البرنامج بطباعة ٤٠؛ فالحلقة تمرّ على أربعة أغراض.', head: 'int total = 0;', loop: 'int i = 1; i <= 4; i++', work: 'total += i * 10;', correct: 2, options: ['قيمة العدّاد تُستخدم في شرط الحلقة فقط، فيُضاف ١٠ كل مرة.', 'تزيد قيمة ما نضيفه في كل دورة، لكن المجموع النهائي يساوي ٤٠.', 'يتغير المبلغ مع رقم الغرض: ١٠ ثم ٢٠ ثم ٣٠ ثم ٤٠، فيُطبع ١٠٠.'] },
    trace: { prompt: 'يقول زميلك: إسناد الثمن إلى المجموع في كل دورة سيجمّع ثمن الأغراض.', head: 'int total = 0;', loop: 'int i = 1; i <= 4; i++', work: 'total = 10;', correct: 1, options: ['تطبع الحلقة ٤٠ لأن العدّاد زار أربع قيم.', 'يستبدل الإسناد المجموع بعشرة في كل دورة. اجمع الثمن مع المجموع السابق.', 'تطبع الحلقة صفرًا لأن المجموع بدأ من صفر.'] }
  };

  let storageWarned = false;
  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  }
  function write(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      if (!storageWarned) {
        storageWarned = true;
        notify('التخزين في المتصفح غير متاح. يمكنك متابعة الرحلة في هذه الصفحة وتصديرها عند الإكمال.');
      }
      return false;
    }
  }
  function getRecords() {
    const stored = read(SESSION_KEY, []);
    if (Array.isArray(stored)) return stored.filter((entry) => entry && typeof entry === 'object');
    return Array.isArray(stored?.sessions) ? stored.sessions.filter((entry) => entry && typeof entry === 'object') : [];
  }
  const storedPreferences = read(PREFS_KEY, {});
  const preferences = { online: storedPreferences?.online !== false, muted: storedPreferences?.muted === true, ambient: false };
  let records = getRecords();
  let active = null;
  let step = 0;
  let retentionId = null;
  let toastTimeout;
  let previewMode = false;
  let previewPreferences = null;
  let clockMark = null;
  let pageActive = true;
  let clockSaved = 0;
  let delaySubmit = false;

  function notify(message) {
    const toast = $('toast');
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => { toast.hidden = true; }, 5000);
  }

  function save(record = active) {
    if (!record || (previewMode && record === active)) return;
    record.updatedAt = Date.now();
    const latest = getRecords();
    const merged = new Map();
    for (const item of [...records, ...latest]) merged.set(item.id || JSON.stringify(item), item);
    merged.set(record.id, record);
    records = [...merged.values()];
    write(SESSION_KEY, records);
    emit('records', { id: record.id });
    if (record.enrollment) emit('class-progress', {
      memberId: record.enrollment.memberId,
      step: record.completedAt ? 8 : Math.max(record.step, record.unlocked),
      completed: Boolean(record.completedAt)
    });
  }

  function newRecord() {
    const now = Date.now();
    return {
      schema: SCHEMA, id: typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : now + '-' + Math.random().toString(36).slice(2),
      createdAt: now, startedAt: now, updatedAt: now, elapsedActiveSeconds: 0,
      step: 1, unlocked: 1, duration: 25, focus: false, nickname: '', classCode: '', intention: '',
      diagnostic: [], level: null, weakPoint: null, weakPoints: [], idea: {}, items: 0, visual: null,
      cppCode: null, tab: 0, debateChoice: '', ifadaValues: '', passed: {}, attempted: {},
      parking: [], metrics: { cppRuns: 0, cppErrors: 0, transferAttempts: 0, classificationWrong: 0, step7Wrong: 0, hints: 0, helpRequests: 0, pausedSteps: [] }
    };
  }

  function hydrate(record) {
    const base = newRecord();
    const safeStep = Math.max(1, Math.min(8, Math.trunc(Number(record.step) || 1)));
    const unlocked = record.completedAt ? 8 : Math.max(safeStep, Math.min(8, Math.trunc(Number(record.unlocked) || safeStep)));
    const legacy = record.schema !== SCHEMA;
    const diagnostic = Array.isArray(record.diagnostic) ? record.diagnostic : [];
    const diagnosed = Boolean(record.level && diagnostic.length === 2 && diagnostic.every(Boolean));
    const weakPoints = legacy && diagnosed ? [...new Set(diagnostic.filter((value) => Object.hasOwn(weakLabels, value)))]
      : (Array.isArray(record.weakPoints) ? record.weakPoints : [record.weakPoint]).filter((value) => Object.hasOwn(weakLabels, value));
    const weakPoint = weakPoints[0] || ((legacy && diagnosed) || record.weakPoint === 'enrichment' ? 'enrichment' : null);
    const passed = { ...record.passed };
    const attempted = record.attempted || {
      1: unlocked > 1,
      2: diagnosed,
      3: passed.classification === 'checked',
      4: Boolean(passed.idea),
      5: Boolean(record.visual?.predicted || passed.visual),
      6: Number(record.metrics?.cppRuns) > 0 || Boolean(passed.cpp),
      7: Boolean(passed.debate || passed.ifada)
    };
    if (legacy) {
      passed.ifada = false;
      if (weakPoint !== record.weakPoint) passed.debate = false;
    }
    const idea = {};
    for (const [name, part] of Object.entries(ideaChoices)) {
      const value = record.idea?.[name];
      if (legacy && passed.idea) idea[name] = part.value;
      else if ([...$('idea-form').elements[name]].some((radio) => radio.value === value)) idea[name] = value;
    }
    const metrics = { ...base.metrics, ...record.metrics };
    if (legacy) {
      if (unlocked >= 3 && record.metrics?.classificationWrong === undefined) metrics.classificationWrong = null;
      if (unlocked >= 7 && record.metrics?.step7Wrong === undefined) metrics.step7Wrong = null;
    }
    metrics.pausedSteps = Array.isArray(metrics.pausedSteps) ? metrics.pausedSteps : [];
    const elapsed = Number(record.elapsedActiveSeconds);
    return {
      ...base, ...record, schema: SCHEMA, attempted, diagnostic, weakPoint, weakPoints, passed, metrics,
      step: record.completedAt ? 8 : safeStep, unlocked,
      elapsedActiveSeconds: Number.isFinite(elapsed) && elapsed > 0 ? elapsed : 0,
      legacyCompletedTiming: record.legacyCompletedTiming || Boolean(legacy && record.completedAt),
      legacyIdea: legacy ? record.idea : record.legacyIdea,
      legacyIfada: legacy ? record.ifadaValues : record.legacyIfada,
      idea, ifadaValues: legacy ? '' : (record.ifadaValues || ''),
      debateChoice: legacy && weakPoint !== record.weakPoint ? '' : (record.debateChoice || ''),
      retention: record.completedAt ? { dueAt: Number(record.completedAt) + 3 * DAY, ...record.retention } : record.retention,
      duration: Number(record.duration) === 45 ? 45 : 25,
      items: Math.max(0, Math.min(4, Math.trunc(Number(record.items) || 0))),
      parking: Array.isArray(record.parking) ? record.parking : []
    };
  }

  function welcomeState() {
    const resumable = records.filter((entry) => entry?.id && !entry.completedAt && Number(entry.step) >= 1 && Number(entry.step) <= 8).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
    $('start-btn').hidden = Boolean(resumable);
    $('resume-btn').hidden = !resumable;
    $('new-btn').hidden = !resumable;
    $('resume-btn').textContent = resumable ? 'استئناف مسيرك من الخطوة ' + number.format(resumable.step) : '';
    $('resume-btn').dataset.session = resumable?.id || '';
    $('welcome-review-btn').hidden = !latestCompleted();
    $('welcome-retention-btn').hidden = !latestDue();
  }
  function resume(id) {
    const record = getRecords().find((entry) => entry.id === id) || records.find((entry) => entry.id === id);
    if (record && !record.completedAt) start(record);
    else welcomeState();
  }

  function latestCompleted() {
    return records.filter((entry) => entry.id && Number(entry.completedAt) > 0).sort((a, b) => b.completedAt - a.completedAt)[0];
  }
  function showDialog(dialog) {
    if (!dialog || dialog.open) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }
  function closeDialog(dialog) {
    if (!dialog?.open) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }
  document.querySelectorAll('dialog [data-close]').forEach((button) => button.addEventListener('click', () => closeDialog(button.closest('dialog'))));

  function syncSettings() {
    $('sovereignty-toggle').setAttribute('aria-pressed', String(!preferences.online));
    $('sovereignty-toggle').title = preferences.online ? 'فعّل السيادة المحلية لإيقاف اتصال المرافق' : 'أعِد اتصال المرافق';
    const audible = preferences.ambient && !preferences.muted;
    for (const id of ['welcome-mute', 'ambient-toggle']) {
      $(id).setAttribute('aria-pressed', String(audible));
      $(id).textContent = audible ? 'أوقف صوت الصحراء' : 'شغّل صوت الصحراء';
    }
    $('global-mute').setAttribute('aria-pressed', String(preferences.muted));
    $('global-mute').textContent = preferences.muted ? 'شغّل الصوت' : 'كتم الصوت';
    emit('preferences', { ...preferences });
  }

  $('sovereignty-toggle').addEventListener('click', () => {
    preferences.online = !preferences.online;
    savePreferences();
    syncSettings();
    notify(preferences.online ? 'المرافق المتصل متاح.' : 'السيادة المحلية مفعّلة. يعمل المرافق دون اتصال.');
  });
  function savePreferences() {
    if (previewMode) return;
    write(PREFS_KEY, { online: preferences.online, muted: preferences.muted });
  }

  $('global-mute').addEventListener('click', () => {
    preferences.muted = !preferences.muted;
    savePreferences();
    syncSettings();
  });
  for (const id of ['welcome-mute', 'ambient-toggle']) {
    $(id).addEventListener('click', () => {
      preferences.ambient = !preferences.ambient || preferences.muted;
      if (preferences.ambient && preferences.muted) {
        preferences.muted = false;
        savePreferences();
      }
      syncSettings();
    });
  }
  listen('ambient-unavailable', () => {
    preferences.ambient = false;
    syncSettings();
    notify('تعذّر تشغيل صوت الصحراء في هذا المتصفح.');
  });

  function setFocus(on) {
    document.body.classList.toggle('focus-mode', on);
    $('focus-setup').checked = on;
    $('focus-mode-btn').setAttribute('aria-pressed', String(on));
    if (on) $('step-map').open = false;
  }

  function context() {
    return {
      step, title: titles[step], level: active?.level, weakPoint: active?.weakPoint,
      weakPoints: active?.weakPoints || [], completed: Boolean(active?.completedAt),
      attempted: Boolean(active?.attempted[step]), preview: previewMode
    };
  }
  listen('ready', () => { syncSettings(); emit('step', context()); });
  listen('notice', ({ message } = {}) => { if (message) notify(message); });

  function noteAttempt() {
    if (!active || step < 1 || step > 7 || active.attempted[step]) return;
    active.attempted[step] = true;
    save();
    emit('attempt', { step });
  }

  function forwardPaused(target) {
    return !previewMode && active.metrics.pausedSteps.some((paused) => paused >= step && paused < target);
  }

  function renderMap() {
    $('caravan-current').textContent = 'الخطوة ' + number.format(step) + ' من ٨ — ' + titles[step];
    const list = $('step-list');
    const track = $('progress-track');
    list.replaceChildren();
    track.replaceChildren();
    for (let i = 1; i <= 8; i++) {
      const dot = document.createElement('span');
      dot.className = i === step ? 'current' : i <= active.unlocked ? 'visited' : '';
      track.append(dot);
      const li = document.createElement('li');
      const button = document.createElement('button');
      const locked = i > active.unlocked;
      button.type = 'button';
      button.textContent = (locked ? '🔒 ' : '') + number.format(i) + '. ' + titles[i];
      button.disabled = locked || forwardPaused(i);
      if (i === step) button.setAttribute('aria-current', 'step');
      button.addEventListener('click', () => {
        if (i !== step) showStep(i);
        $('step-map').open = false;
      });
      li.append(button);
      list.append(li);
    }
  }

  function renderGate() {
    if (!active) return;
    const paused = active.metrics.pausedSteps.includes(step);
    $('ack-understanding').hidden = !paused;
    $('btn-did-not-understand').disabled = step === 8;
    $('back-step').hidden = step <= 1;
    $('mirror-btn').disabled = !previewMode && !active.completedAt;
    $('visual-continue').disabled = !previewMode && (!active.passed.visual || paused);
    $('cpp-continue').disabled = !previewMode && (!active.passed.cpp || paused);
    $('debate-continue').disabled = !previewMode && (!(active.passed.debate && active.passed.ifada) || paused);
  }

  function showStep(next, force = false) {
    if (!active || next < 1 || next > active.unlocked) return;
    if (!force && forwardPaused(next)) {
      notify('تابع بعد أن تتّضح الفكرة وتؤكّد استعدادك.');
      return;
    }
    step = next;
    active.step = next;
    document.body.dataset.step = String(step);
    $('welcome').hidden = true;
    $('journey').hidden = false;
    cards.forEach((card) => { card.hidden = Number(card.dataset.card) !== step; });
    if (step === 3) {
      const intermediate = active.level === 'intermediate';
      $('example-beginner').hidden = intermediate;
      $('example-intermediate').hidden = !intermediate;
      $('classify-skip').hidden = !intermediate;
    }
    if (step === 7) renderDebate();
    if (step === 8) renderCompletion();
    renderGate();
    renderMap();
    tick();
    save();
    emit('step', context());
    window.scrollTo(0, 0);
    $('step-title-' + step).focus({ preventScroll: true });
  }

  function advance() {
    if (step >= 8 || delaySubmit) return;
    if (!previewMode && active.metrics.pausedSteps.includes(step)) {
      notify('تابع بعد أن تتّضح الفكرة وتؤكّد استعدادك.');
      return;
    }
    active.unlocked = Math.max(step + 1, active.unlocked);
    showStep(step + 1);
  }

  function start(record, { preview = false } = {}) {
    pauseClock();
    if (active && !previewMode) save();
    previewMode = preview;
    active = record ? hydrate(record) : newRecord();
    clockSaved = active.elapsedActiveSeconds;
    $('judge-preview-banner').hidden = !previewMode;
    step = 0;
    $('setup-form').reset();
    $('diagnostic-form').reset();
    $('classify-form').reset();
    $('idea-form').reset();
    $('transfer-form').reset();
    document.querySelectorAll('[data-card] .feedback').forEach((p) => { p.textContent = ''; });
    $('nickname').value = active.nickname;
    $('class-code').value = active.classCode;
    $('class-code').readOnly = Boolean(active.enrollment);
    $('nickname').readOnly = Boolean(active.enrollment);
    $('intention').value = active.intention;
    $('setup-form').elements.duration.value = String(active.duration);
    $('diagnostic-form').elements['diagnostic-a'].value = active.diagnostic[0] || '';
    $('diagnostic-form').elements['diagnostic-b'].value = active.diagnostic[1] || '';
    $('classify-form').elements['classify-choice'].value = active.classification || '';
    $('idea-form').querySelectorAll('[aria-invalid]').forEach((group) => {
      group.removeAttribute('aria-invalid');
      group.removeAttribute('aria-describedby');
    });
    for (const name of ['init', 'condition', 'increment', 'body']) $('idea-form').elements[name].value = active.idea[name] || '';
    $('ifada-values').value = active.ifadaValues;
    $('transfer-value').value = active.transferValue || '';
    $('transfer-counter').value = active.transferCounter || '';
    selectTab(Number(active.tab) || 0, false);
    setFocus(Boolean(active.focus));
    renderInvoice();
    emit('session', {
      visual: active.visual, visualPassed: Boolean(active.passed.visual), code: active.cppCode,
      cppPassed: Boolean(active.passed.cpp), hintCounts: active.metrics.hintCounts || {},
      enrollment: active.enrollment || null
    });
    showStep(Math.min(active.step, active.unlocked), true);
  }

  listen('class-start', ({ id, nickname, code, classroom } = {}) => {
    if (step !== 0 || typeof id !== 'string' || !id || !classroom || !nickname || !code) return;
    const record = getRecords().find((entry) => entry.enrollment?.memberId === id) ||
      records.find((entry) => entry.enrollment?.memberId === id) || newRecord();
    record.enrollment = { memberId: id, name: classroom };
    record.nickname = nickname;
    record.classCode = code;
    start(record);
  });

  function rememberSetup() {
    active.nickname = $('nickname').value.trim();
    active.classCode = $('class-code').value.trim();
    active.intention = $('intention').value.trim();
    save();
  }
  function updateDuration() {
    const duration = Number($('setup-form').elements.duration.value) === 45 ? 45 : 25;
    if (duration === active.duration) return;
    active.duration = duration;
    active.overtimeNotified = false;
    save();
    tick();
  }
  $('setup-form').addEventListener('input', (event) => {
    if (event.target.name === 'duration') updateDuration();
    else if (event.target.id !== 'focus-setup') rememberSetup();
  });
  $('setup-form').addEventListener('submit', (event) => {
    event.preventDefault();
    rememberSetup();
    if (active.nickname || active.intention) noteAttempt();
    if (!active.nickname || !active.intention) {
      $('setup-feedback').textContent = 'اكتب اسمًا مستعارًا ونيّة تعلّم قصيرة.';
      return;
    }
    updateDuration();
    advance();
  });
  function onFocus(on) { active.focus = on; setFocus(on); save(); }
  $('focus-setup').addEventListener('change', (event) => onFocus(event.target.checked));
  $('focus-mode-btn').addEventListener('click', () => onFocus(!active.focus));

  function accrueClock() {
    if (!active || clockMark === null) return;
    const now = performance.now();
    active.elapsedActiveSeconds += Math.max(0, now - clockMark) / 1000;
    clockMark = now;
  }

  function pauseClock() {
    accrueClock();
    clockMark = null;
  }

  function tick() {
    if (!active || !step) {
      $('welcome-retention-btn').hidden = !latestDue();
      return;
    }
    if (document.hidden || !pageActive || active.completedAt) pauseClock();
    else if (clockMark === null) clockMark = performance.now();
    else accrueClock();
    const remaining = active.duration * 60 - Math.floor(active.elapsedActiveSeconds);
    const seconds = Math.abs(remaining);
    const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
    $('timer').textContent = (remaining < 0 ? '+' : '') + minutes + ':' + String(seconds % 60).padStart(2, '0');
    $('timer').classList.toggle('overtime', remaining < 0);
    $('timer').setAttribute('aria-label', remaining < 0 ? 'وقت نشط إضافي' : 'الوقت النشط المتبقي');
    if (remaining < 0 && !active.overtimeNotified && !active.completedAt) {
      active.overtimeNotified = true;
      save();
      notify('انتهى الوقت النشط المقترح. تابع المسير على وتيرتك.');
    }
    if (!previewMode && !active.completedAt && active.elapsedActiveSeconds - clockSaved >= 5) {
      clockSaved = active.elapsedActiveSeconds;
      save();
    }
    if (active.completedAt) $('mirror-retention-btn').hidden = !due(active);
  }

  function stopClockForPage() {
    pauseClock();
    if (active && !active.completedAt) save();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopClockForPage();
    else tick();
  });
  window.addEventListener('pagehide', () => {
    pageActive = false;
    stopClockForPage();
  });
  window.addEventListener('pageshow', () => {
    pageActive = true;
    tick();
  });

  $('start-btn').addEventListener('click', () => start());
  $('new-btn').addEventListener('click', () => start());
  $('welcome-review-btn').addEventListener('click', () => {
    const record = latestCompleted();
    if (!record) return;
    start(record);
    openMirror();
  });
  $('resume-btn').addEventListener('click', () => resume($('resume-btn').dataset.session));
  const sessionTools = $('session-tools');
  const toolsSummary = $('session-tools-summary');
  document.addEventListener('pointerdown', (event) => {
    if (sessionTools.open && !sessionTools.contains(event.target)) sessionTools.open = false;
  });
  document.addEventListener('focusin', (event) => {
    if (sessionTools.open && !sessionTools.contains(event.target)) sessionTools.open = false;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !sessionTools.open || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    sessionTools.open = false;
    toolsSummary.focus();
  });
  sessionTools.addEventListener('click', (event) => {
    if (!event.target.closest('button')) return;
    sessionTools.open = false;
    if (!$('parking-dialog').open) toolsSummary.focus();
  });

  listen('judge-preview', () => {
    if (previewMode) return;
    previewPreferences = { ...preferences };
    const demo = newRecord();
    Object.assign(demo, { nickname: 'معاينة المحكّم', intention: 'استعراض مراحل الدرس', level: 'intermediate', weakPoint: 'enrichment', unlocked: 8 });
    start(demo, { preview: true });
  });
  $('judge-preview-exit').addEventListener('click', () => {
    Object.assign(preferences, previewPreferences);
    previewPreferences = null;
    returnToWelcome();
    syncSettings();
    $('welcome-diwan-btn').focus();
  });
  $('back-step').addEventListener('click', () => showStep(step - 1));
  $('step-voice').addEventListener('click', () => emit('speak', { text: speeches[step], track: 'step-' + step }));
  $('btn-did-not-understand').addEventListener('click', () => {
    if (!active || step === 8) return;
    if (!previewMode && !active.metrics.pausedSteps.includes(step)) active.metrics.pausedSteps.push(step);
    active.metrics.helpRequests++;
    save();
    renderGate();
    renderMap();
    emit('help', context());
  });
  $('ack-understanding').addEventListener('click', () => {
    active.metrics.pausedSteps = active.metrics.pausedSteps.filter((value) => value !== step);
    save();
    renderGate();
    renderMap();
    const card = cards[step - 1];
    [...card.querySelectorAll('button.primary')].find((button) => !button.disabled && !button.closest('[hidden]'))?.focus();
  });

  const diagnosticForm = $('diagnostic-form');
  const classifyForm = $('classify-form');

  function readDiagnostic() {
    return [diagnosticForm.elements['diagnostic-a'].value, diagnosticForm.elements['diagnostic-b'].value];
  }
  diagnosticForm.addEventListener('change', () => {
    active.diagnostic = readDiagnostic();
    save();
  });
  diagnosticForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const answers = readDiagnostic();
    if (!answers.every(Boolean)) return;
    noteAttempt();
    const weakPoints = answers.filter((answer) => Object.hasOwn(weakLabels, answer));
    const weakPoint = weakPoints[0] || 'enrichment';
    if (active.weakPoint !== weakPoint) {
      active.debateChoice = '';
      active.passed.debate = false;
      $('debate-feedback').textContent = '';
    }
    active.diagnostic = answers;
    active.weakPoints = weakPoints;
    active.level = weakPoints.length ? 'beginner' : 'intermediate';
    active.weakPoint = weakPoint;
    save();
    advance();
  });
  classifyForm.addEventListener('change', () => {
    active.classification = classifyForm.elements['classify-choice'].value;
    $('classify-feedback').textContent = '';
    save();
  });
  classifyForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const answer = classifyForm.elements['classify-choice'].value;
    if (!answer) return;
    noteAttempt();
    if (answer !== 'known') {
      active.metrics.classificationWrong = (active.metrics.classificationWrong ?? 0) + 1;
      $('classify-feedback').textContent = 'ابحث عن المهمة التي يمكن معرفة عدد مرات تكرارها من البداية.';
      save();
      return;
    }
    active.passed.classification = 'checked';
    save();
    advance();
  });
  $('classify-skip').addEventListener('click', () => {
    if (active.level !== 'intermediate') return;
    active.passed.classification = 'summary';
    save();
    advance();
  });

  function renderInvoice() {
    const items = $('invoice-items');
    items.hidden = active.items === 0;
    [...items.children].forEach((item, i) => {
      item.hidden = i >= active.items;
      item.classList.toggle('counted', !item.hidden);
      if (i === active.items - 1) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    });
    $('invoice-total').textContent = 'المجموع ' + number.format(active.items * 10) + ' ريال';
    $('add-item').disabled = active.items >= 4;
  }

  $('add-item').addEventListener('click', () => {
    if (active.items >= 4) return;
    active.items++;
    $('idea-feedback').textContent = '';
    renderInvoice();
    save();
  });
  const ideaForm = $('idea-form');
  ideaForm.addEventListener('change', ({ target }) => {
    if (!Object.hasOwn(ideaChoices, target.name)) return;
    active.idea[target.name] = target.value;
    const group = target.closest('fieldset');
    group.removeAttribute('aria-invalid');
    group.removeAttribute('aria-describedby');
    $('idea-feedback').textContent = '';
    save();
  });

  function normalized(text) {
    return String(text).normalize('NFKC').replace(/[٠-٩۰-۹]/g, (digit) =>
      String('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(digit) % 10))
      .replace(/[\u061C\u064B-\u065F\u0670\u200E\u200Fـ]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();
  }

  ideaForm.addEventListener('submit', (event) => {
    event.preventDefault();
    noteAttempt();
    if (active.items !== 4) {
      $('idea-feedback').textContent = 'أضف الأغراض الأربعة أولًا حتى تظهر الفاتورة كاملة.';
      $('add-item').focus();
      return;
    }
    let firstError;
    for (const [name, part] of Object.entries(ideaChoices)) {
      const choices = ideaForm.elements[name];
      const invalid = choices.value !== part.value;
      const group = choices[0].closest('fieldset');
      if (invalid) {
        group.setAttribute('aria-invalid', 'true');
        firstError ||= { part, group, choice: [...choices].find((radio) => radio.checked) || choices[0] };
      } else {
        group.removeAttribute('aria-invalid');
        group.removeAttribute('aria-describedby');
      }
    }
    if (firstError) {
      ideaForm.querySelectorAll('[aria-describedby="idea-feedback"]').forEach((group) => group.removeAttribute('aria-describedby'));
      $('idea-feedback').textContent = firstError.part.feedback;
      firstError.group.setAttribute('aria-describedby', 'idea-feedback');
      firstError.choice.focus();
      return;
    }
    active.passed.idea = true;
    save();
    advance();
  });

  listen('visual-attempt', () => { if (step === 5) noteAttempt(); });
  listen('visual-progress', ({ state, passed } = {}) => {
    if (!active || step !== 5) return;
    active.visual = state;
    if (passed) {
      active.passed.visual = true;
      $('visual-feedback').textContent = 'اكتمل التتبّع ونجح التوقّع.';
    }
    save();
    renderGate();
  });
  $('visual-continue').addEventListener('click', () => { if (previewMode || active.passed.visual) advance(); });

  function selectTab(index, focus) {
    if (!tabs[index]) index = 0;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      $(tab.getAttribute('aria-controls')).hidden = i !== index;
    });
    if (focus) tabs[index].focus();
  }
  function changeTab(index) {
    selectTab(index, true);
    active.tab = index;
    save();
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => changeTab(i));
    tab.addEventListener('keydown', (event) => {
      const next = { ArrowLeft: (i + 1) % 3, ArrowRight: (i + 2) % 3, Home: 0, End: 2 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      changeTab(next);
    });
  });
  document.querySelectorAll('[data-tab-target]').forEach((button) => button.addEventListener('click', () => changeTab(Number(button.dataset.tabTarget))));
  listen('cpp-edit', ({ code } = {}) => {
    if (!active || step !== 6) return;
    active.cppCode = code;
    active.passed.cpp = false;
    $('cpp-feedback').textContent = '';
    save();
    renderGate();
  });
  listen('cpp-result', ({ code, passed, error, stdout, iterations, attempted } = {}) => {
    if (!active || step !== 6) return;
    active.cppCode = code;
    active.cppLastResult = { passed, error, stdout, iterations };
    active.metrics.cppRuns++;
    if (attempted !== false && typeof code === 'string' && code.trim()) noteAttempt();
    if (error) active.metrics.cppErrors++;
    active.passed.cpp = passed;
    $('cpp-feedback').textContent = passed ? 'نجحت الفاتورة. يمكنك الانتقال إلى المناظرة.' : '';
    save();
    renderGate();
  });
  $('cpp-continue').addEventListener('click', () => { if (previewMode || active.passed.cpp) advance(); });

  const debateForm = $('debate-form');
  function renderDebate() {
    const task = debates[active.weakPoint] || debates.trace;
    $('debate-prompt').textContent = task.prompt;
    $('debate-code').textContent = task.head + '\nfor (' + task.loop + ') {\n    ' + task.work + '\n}\nstd::cout << total;';
    const options = $('debate-options');
    options.replaceChildren();
    task.options.forEach((option, index) => {
      const label = document.createElement('label');
      label.className = 'choice-card';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'debate-choice';
      input.required = true;
      input.value = String(index);
      input.checked = input.value === active.debateChoice;
      const description = document.createElement('span');
      description.textContent = option;
      label.append(input, description);
      options.append(label);
    });
    $('debate-feedback').textContent = active.passed.debate ? 'حجّة سليمة؛ ربطت المقارنة بسلوك الحلقة.' : '';
    $('ifada-feedback').textContent = active.passed.ifada ? 'تتبّع صحيح.' : '';
  }
  debateForm.addEventListener('change', ({ target }) => {
    active.debateChoice = target.value;
    active.passed.debate = false;
    $('debate-feedback').textContent = '';
    save();
    renderGate();
  });
  debateForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const task = debates[active.weakPoint] || debates.trace;
    const answer = debateForm.elements['debate-choice'].value;
    if (!answer) return;
    noteAttempt();
    active.passed.debate = answer === String(task.correct);
    if (!active.passed.debate) active.metrics.step7Wrong = (active.metrics.step7Wrong ?? 0) + 1;
    $('debate-feedback').textContent = active.passed.debate ? 'حجّة سليمة؛ بيّنت أثر السطر موضع الخلاف.' : 'تتبّع دورة واحدة ثم قارن الحجة بما يتغيّر في الذاكرة.';
    save();
    renderGate();
  });
  $('ifada-values').addEventListener('input', (event) => {
    active.ifadaValues = event.target.value;
    active.passed.ifada = false;
    $('ifada-feedback').textContent = '';
    save();
    renderGate();
  });
  $('ifada-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const values = normalized($('ifada-values').value).split(/[\s,،؛;]+/);
    if (!values.every((value) => /^-?\d+$/.test(value))) {
      $('ifada-feedback').textContent = 'اكتب قيمًا تامة مفصولة بفواصل.';
      return;
    }
    noteAttempt();
    active.passed.ifada = values.map(Number).join(',') === '10,7,4';
    if (!active.passed.ifada) active.metrics.step7Wrong = (active.metrics.step7Wrong ?? 0) + 1;
    $('ifada-feedback').textContent = active.passed.ifada ? 'صحيح. عند بلوغ العدّاد ١ يصبح الشرط خاطئًا، فلا يدخل جسم الحلقة.' : 'أنقص ٣ بعد كل دورة، وافحص الشرط قبل إدراج القيمة التالية.';
    save();
    renderGate();
  });
  $('debate-continue').addEventListener('click', () => {
    if (previewMode || (active.passed.debate && active.passed.ifada)) advance();
  });

  function inputNumber(value, currency = false) {
    let text = normalized(value);
    if (currency) text = text.replace(/\s*(?:ريال(?:ا)?|ر\.?س\.?)$/u, '').trim();
    if (!/^\d+$/.test(text)) return null;
    const amount = Number(text);
    return Number.isSafeInteger(amount) ? amount : null;
  }
  function renderCompletion() {
    const complete = Boolean(active.completedAt);
    $('transfer-form').hidden = complete;
    $('completion').hidden = !complete;
    if (complete) {
      $('retention-date').textContent = active.retention?.submittedAt ? 'سُجِّلت إجابة اختبار الاستبقاء.' : 'يفتح اختبار الاستبقاء في ' + dates.format(active.retention.dueAt) + '، بعد ٧٢ ساعة من الإكمال.';
    }
  }
  for (const [id, key] of [['transfer-value', 'transferValue'], ['transfer-counter', 'transferCounter']]) {
    $(id).addEventListener('input', (event) => {
      active[key] = event.target.value;
      $('transfer-feedback').textContent = '';
      save();
    });
  }
  $('transfer-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (active.completedAt) return;
    const total = inputNumber($('transfer-value').value, true);
    const counter = inputNumber($('transfer-counter').value);
    if (total === null || counter === null) {
      $('transfer-feedback').textContent = 'أدخل قيمتين عدديتين تامّتين.';
      return;
    }
    active.metrics.transferAttempts++;
    active.transferValue = $('transfer-value').value;
    active.transferCounter = $('transfer-counter').value;
    if (total !== 150 || counter !== 6) {
      $('transfer-feedback').textContent = 'لم تُقبل الإجابة. راجع المجموع والعدّاد وحاول مرة أخرى.';
      save();
      return;
    }
    pauseClock();
    const now = Date.now();
    active.completedAt = now;
    active.retention = { dueAt: now + 3 * DAY };
    active.passed.transfer = true;
    save();
    renderCompletion();
    renderGate();
    tick();
    emit('step', context());
    $('mirror-finish').focus();
  });

  function renderParking() {
    const list = $('parking-list');
    list.replaceChildren();
    active.parking.forEach((note, index) => {
      const li = document.createElement('li');
      const text = document.createElement('span');
      const remove = document.createElement('button');
      text.textContent = note;
      remove.type = 'button';
      remove.textContent = 'أزل';
      remove.setAttribute('aria-label', 'أزل الخاطرة ' + number.format(index + 1));
      remove.addEventListener('click', () => {
        active.parking.splice(index, 1);
        save();
        renderParking();
        $('parking-input').focus();
      });
      li.append(text, remove);
      list.append(li);
    });
    if (!active.parking.length) {
      const li = document.createElement('li');
      li.textContent = 'دفترك خالٍ الآن.';
      list.append(li);
    }
  }
  $('parking-lot-btn').addEventListener('click', () => { renderParking(); showDialog($('parking-dialog')); });
  $('parking-dialog').addEventListener('close', () => {
    if (!$('journey').hidden) toolsSummary.focus();
  });
  $('parking-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const value = $('parking-input').value.trim();
    if (!value) { notify('اكتب خاطرة قبل حفظها.'); return; }
    if (active.parking.length >= 50) { notify('أزل خاطرة لإفساح مكان لخاطرة جديدة.'); return; }
    active.parking.push(value);
    save();
    $('parking-input').value = '';
    renderParking();
  });

  listen('metric', ({ name, hintStep, used } = {}) => {
    if (!active?.attempted[step] || name !== 'hints' || hintStep !== step || step > 7) return;
    active.metrics.hints++;
    active.metrics.hintCounts = { ...active.metrics.hintCounts, [step]: used };
    save();
  });
  const advice = {
    init: 'اكتب نقطة البداية للعدّاد وللمجموع قبل تتبّع أي دورة.',
    condition: 'جرّب قيمة عند الحدّ وقيمة بعده، وسجّل أين يتوقّف التنفيذ.',
    increment: 'تتبّع الفرق بين الانتقال إلى الغرض التالي وإضافة ثمنه إلى المجموع.',
    trace: 'ارسم جدولًا من عمودين للعدّاد والمجموع، ثم جرّب تغيير مقدار الزيادة.',
    enrichment: 'جرّب جعل قيمة ما تضيفه في كل دورة تعتمد على العدّاد، ثم فسّر أثر ذلك في المجموع.'
  };
  function renderMirror() {
    const list = $('mirror-data');
    const seconds = Math.floor(active.elapsedActiveSeconds);
    const elapsed = active.legacyCompletedTiming ? 'غير مسجّل في هذه الرحلة' : number.format(Math.floor(seconds / 60)) + ' دقيقة و' + number.format(seconds % 60) + ' ثانية';
    const recorded = (value) => value == null ? 'غير مسجّلة في هذه الرحلة' : number.format(value);
    const retention = active.retention;
    const diagnosticResult = active.weakPoint === 'enrichment' ? 'مسار متقدم — لا توجد فجوة تشخيصية'
      : active.weakPoints.length ? active.weakPoints.map((key) => weakLabels[key]).join('، ') : 'قيد التشخيص';
    $('mirror-preview-note').hidden = !previewMode;
    $('mirror-data-title').textContent = previewMode ? 'بيانات جلسة المعاينة التوضيحية' : 'البيانات المقاسة فعلياً';
    $('export-data').hidden = previewMode;
    $('delete-data').hidden = previewMode;
    const entries = [
      ['الاسم المستعار', active.nickname], ['رمز الصف', active.classCode || 'تعلّم حر'],
      ['نيّة التعلّم', active.intention], ['الوقت النشط', elapsed],
      ['نتيجة التشخيص', diagnosticResult],
      ['تشغيلات المختبر', number.format(active.metrics.cppRuns)], ['أخطاء المحاكاة', number.format(active.metrics.cppErrors)],
      ['المحاولات الخاطئة المسجّلة في الخطوة ٣', recorded(active.metrics.classificationWrong)],
      ['المحاولات الخاطئة المسجّلة في الخطوة ٧', recorded(active.metrics.step7Wrong)],
      ['التلميحات المطلوبة', number.format(active.metrics.hints)], ['طلبات التوضيح', number.format(active.metrics.helpRequests)],
      ['محاولات مسألة النقل', number.format(active.metrics.transferAttempts)],
      ['الاستبقاء', retention?.submittedAt ? (retention.passed ? 'إجابة صحيحة' : 'تحتاج إلى مراجعة')
        : retention?.dueAt ? dates.format(retention.dueAt) : 'يُجدول عند إكمال الرحلة']
    ];
    list.replaceChildren();
    for (const [key, value] of entries) {
      const div = document.createElement('div');
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = key;
      dd.textContent = value;
      div.append(dt, dd);
      list.append(div);
    }
    $('mirror-advice').textContent = advice[active.weakPoint] || 'أكمل التشخيص لتحديد موضع التدريب.';
    $('mirror-retention-btn').hidden = previewMode || !due(active);
  }
  function openMirror() {
    if (!active || (!previewMode && !active.completedAt)) return;
    renderMirror();
    $('delete-confirmation').hidden = true;
    showDialog($('mirror-dialog'));
  }
  $('mirror-btn').addEventListener('click', openMirror);
  $('mirror-finish').addEventListener('click', openMirror);

  function download(data, filename) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  $('export-data').addEventListener('click', () => download({ exportedAt: new Date().toISOString(), sessions: [active] }, 'maqalid-my-records.json'));
  $('delete-data').addEventListener('click', () => {
    if (previewMode) return;
    $('delete-confirmation').hidden = false;
    $('delete-feedback').textContent = '';
    $('cancel-delete').focus();
  });
  $('cancel-delete').addEventListener('click', () => { $('delete-confirmation').hidden = true; $('delete-data').focus(); });

  function returnToWelcome() {
    clockMark = null;
    previewMode = false;
    $('judge-preview-banner').hidden = true;
    active = null;
    step = 0;
    document.body.dataset.step = '0';
    setFocus(false);
    $('journey').hidden = true;
    cards.forEach((card) => { card.hidden = true; });
    $('welcome').hidden = false;
    welcomeState();
    emit('step', context());
    window.scrollTo(0, 0);
  }
  $('confirm-delete').addEventListener('click', () => {
    if (previewMode) return;
    const removed = [SESSION_KEY, API_KEY, PREFS_KEY].map((key) => write(key, null));
    try { sessionStorage.removeItem(API_KEY); } catch { removed.push(false); }
    if (!removed.every(Boolean)) {
      $('delete-feedback').textContent = 'تعذّر تأكيد حذف جميع البيانات. جرّب مرة أخرى بعد تمكين التخزين.';
      return;
    }
    records = [];
    retentionId = null;
    preferences.online = true;
    preferences.muted = false;
    preferences.ambient = false;
    document.querySelectorAll('dialog[open]').forEach(closeDialog);
    document.querySelectorAll('form').forEach((form) => form.reset());
    $('parking-list').replaceChildren();
    $('mirror-data').replaceChildren();
    $('mirror-advice').textContent = '';
    emit('purge');
    emit('records', {});
    syncSettings();
    returnToWelcome();
    notify('حُذفت بيانات مقاليد من هذا المتصفح.');
  });

  function due(record) {
    return Boolean(record?.completedAt && record?.retention?.dueAt <= Date.now() && !record?.retention?.submittedAt);
  }
  function latestDue() {
    return records.filter(due).sort((a, b) => b.completedAt - a.completedAt)[0];
  }
  function showRetention(record, simulated = false) {
    if (!record || !record.completedAt || record.retention?.submittedAt || (!simulated && !due(record))) return false;
    retentionId = record.id;
    delaySubmit = simulated;
    $('retention-form').reset();
    $('retention-feedback').textContent = '';
    $('retention-submit').disabled = false;
    $('retention-intro').textContent = (simulated ? 'محاكاة اختبار مؤجل، ونتيجتها للمعاينة فقط. ' : '') + RETENTION_PROMPT;
    showDialog($('retention-dialog'));
    return true;
  }
  $('retention-dialog').addEventListener('close', () => { delaySubmit = false; retentionId = null; });
  $('welcome-retention-btn').addEventListener('click', () => showRetention(latestDue()));
  $('mirror-retention-btn').addEventListener('click', () => showRetention(active));
  listen('retention-preview', ({ id, sample } = {}) => {
    const record = id ? records.find((entry) => entry.id === id) : null;
    const preview = record?.completedAt && !record.retention?.submittedAt ? record : sample;
    showRetention(preview, true);
  });
  $('retention-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if ($('retention-submit').disabled) return;
    const answer = $('retention-value').value;
    const condition = $('retention-condition').value;
    const total = inputNumber(answer, true);
    const counter = inputNumber(condition);
    if (total === null || counter === null) {
      $('retention-feedback').textContent = 'أدخل قيمتين عدديتين تامّتين.';
      return;
    }
    const passed = total === 62 && counter === 5;
    if (!delaySubmit) {
      const record = active?.id === retentionId ? active : records.find((item) => item.id === retentionId);
      if (!due(record)) { $('retention-feedback').textContent = 'هذا الاختبار غير متاح الآن.'; return; }
      record.retention = { ...record.retention, submittedAt: Date.now(), answer, condition, counter, passed };
      save(record);
      welcomeState();
      if (active?.completedAt) { renderCompletion(); renderMirror(); }
    }
    $('retention-submit').disabled = true;
    $('retention-feedback').textContent = passed ? 'إجابة صحيحة. جمعت مبالغ الأسابيع الأربعة وحدّدت لحظة التوقّف.'
      : 'المجموع ٦٢ ريالًا (٢٠ + ١٧ + ١٤ + ١١). يفشل شرط الاستمرار عندما يبلغ العدّاد ٥.';
  });

  window.addEventListener('storage', (event) => {
    if (event.key === SESSION_KEY || event.key === null) {
      records = getRecords();
      if (active && !previewMode && !records.some((entry) => entry.id === active.id)) {
        document.querySelectorAll('dialog[open]').forEach(closeDialog);
        emit('purge');
        returnToWelcome();
      }
      if (!step) welcomeState();
      emit('records', {});
    }
    if (!previewMode && (event.key === PREFS_KEY || event.key === null)) {
      const next = read(PREFS_KEY, {});
      preferences.online = next?.online !== false;
      preferences.muted = next?.muted === true;
      syncSettings();
    }
  });

  welcomeState();
  syncSettings();
  setInterval(tick, 1000);

  async function registerOfflineWorker() {
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
    try {
      const root = new URL('.', document.baseURI);
      const registration = await navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' });
      const oldScope = new URL('js/', root).href;
      const legacyWorker = new URL('js/dashboard.js', root).href;
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const previous of registrations) {
        if (previous.scope !== oldScope || previous.scope === registration.scope) continue;
        const worker = previous.installing || previous.waiting || previous.active;
        if (worker && worker.scriptURL.split('?')[0] === legacyWorker) await previous.unregister();
      }
    } catch {
      // The lesson remains available if the browser declines offline access.
    }
  }
  registerOfflineWorker();
})();
