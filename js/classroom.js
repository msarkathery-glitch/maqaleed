(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const teacher = $('teacher-dialog');
  const student = $('student-join-dialog');
  const createForm = $('teacher-create-form');
  const joinForm = $('student-join-form');
  const syncKey = 'maqalid_class_sync_v1';
  const api = '/api/classes';
  const numerals = new Intl.NumberFormat('ar-u-nu-arab');
  const errors = {
    sign_in: 'سجّل الدخول إلى الموقع بحساب ChatGPT ثم أعد المحاولة.',
    invalid_class: 'اكتب اسمًا صالحًا للصف.',
    invalid_join: 'تحقّق من رمز الانضمام والاسم المستعار.',
    unknown_code: 'لم نعثر على صف بهذا الرمز. راجع الرمز مع مدرّسك.',
    unknown_class: 'هذا الصف غير متاح لحسابك.',
    classroom_unavailable: 'تعذّر الاتصال بخدمة الصفوف. حاول مرة أخرى.'
  };
  let classes = [];
  let chosen = '';
  let selection = 0;
  let rosterBusy = false;
  let createRequest;
  let currentEnrollment;
  let memory = { pending: {}, sent: {} };
  let flushing = false;
  let authNeeded = false;
  let queueGeneration = 0;
  const blockedMembers = new Set();

  function element(tag, text = '') {
    const child = document.createElement(tag);
    child.textContent = text;
    return child;
  }

  function setText(id, value) {
    if ($(id).textContent !== value) $(id).textContent = value;
  }

  async function call(path = '', body) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(api + path, {
        method: body ? 'POST' : 'GET',
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        cache: 'no-store',
        credentials: 'same-origin',
        signal: controller.signal
      });
      const result = await response.json().catch(() => null);
      if (response.ok && result) return result;
      const failure = new Error(errors[result?.error] ||
        (response.status === 401 || response.status === 403 ? errors.sign_in : errors.classroom_unavailable));
      failure.status = response.status;
      throw failure;
    } finally {
      clearTimeout(timeout);
    }
  }

  function feedback(id, error) {
    setText(id, error?.status ? error.message : errors.classroom_unavailable);
  }

  function progressText(progress) {
    if (progress.completedAt) return 'أكمل الدرس';
    if (!progress.step) return 'انضم إلى الصف';
    return 'بلغ الخطوة ' + numerals.format(progress.step) + ' من ٨';
  }

  function paintClassList() {
    const list = $('teacher-classes');
    const rows = classes.map((classroom) => {
      const button = element('button', classroom.name);
      button.type = 'button';
      button.dataset.classroomId = classroom.id;
      button.setAttribute('aria-pressed', String(chosen === classroom.id));
      button.addEventListener('click', () => chooseClass(classroom));
      return button;
    });
    list.replaceChildren(...(rows.length ? rows : [element('p', 'أنشئ صفّك الأول.')]));
  }

  function paintRoster(students) {
    const count = students.length;
    const completed = students.filter((member) => member.completedAt).length;
    setText('teacher-roster-summary', 'المنضمّون ' + numerals.format(count) + ' · المكتملون ' + numerals.format(completed));
    $('teacher-roster-empty').hidden = count !== 0;
    $('teacher-students').replaceChildren(...students.map((member) => {
      const tr = element('tr');
      tr.dataset.complete = String(Boolean(member.completedAt));
      const name = element('th', member.nickname);
      name.scope = 'row';
      tr.append(name, element('td', progressText(member)));
      return tr;
    }));
  }

  async function loadRoster(announce = false) {
    if (!chosen || rosterBusy || !teacher.open) return;
    const id = chosen;
    const version = selection;
    rosterBusy = true;
    $('teacher-refresh').disabled = true;
    try {
      const result = await call('/' + encodeURIComponent(id));
      if (version !== selection || !teacher.open) return;
      paintRoster(result.students);
      if (announce || $('teacher-feedback').textContent === errors.classroom_unavailable) setText('teacher-feedback', announce ? 'حُدّث تقدّم الصف.' : '');
    } catch (error) {
      if (version === selection && teacher.open) feedback('teacher-feedback', error);
    } finally {
      rosterBusy = false;
      $('teacher-refresh').disabled = false;
      if (chosen && version !== selection && teacher.open) loadRoster();
    }
  }

  function chooseClass(classroom) {
    chosen = classroom.id;
    selection++;
    teacher.querySelectorAll('[data-classroom-id]').forEach((button) =>
      button.setAttribute('aria-pressed', String(button.dataset.classroomId === chosen)));
    setText('teacher-roster-title', classroom.name);
    setText('teacher-class-code', classroom.code);
    const invite = new URL('./', document.baseURI);
    invite.searchParams.set('join', classroom.code);
    $('teacher-invite-url').value = invite.href;
    $('teacher-roster').hidden = false;
    $('teacher-students').replaceChildren();
    $('teacher-roster-empty').hidden = true;
    setText('teacher-roster-summary', 'جارٍ تحميل تقدّم الصف…');
    loadRoster();
  }

  $('teacher-open').addEventListener('click', async () => {
    if (teacher.open) return;
    teacher.showModal();
    setText('teacher-feedback', 'جارٍ تحميل الصفوف…');
    try {
      const result = await call();
      if (!teacher.open) return;
      classes = result.classes;
      paintClassList();
      const active = classes.find((item) => item.id === chosen) || classes[0];
      if (active) chooseClass(active);
      else $('teacher-roster').hidden = true;
      setText('teacher-feedback', '');
    } catch (error) {
      if (teacher.open) feedback('teacher-feedback', error);
    }
  });

  createForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = createForm.querySelector('button[type="submit"]');
    if (button.disabled) return;
    const name = $('classroom-name').value.trim();
    if (!name) { setText('teacher-feedback', errors.invalid_class); return; }
    if (createRequest?.name !== name) createRequest = { name, requestId: crypto.randomUUID() };
    button.disabled = true;
    setText('teacher-feedback', 'جارٍ إنشاء الصف…');
    try {
      const { classroom } = await call('', createRequest);
      createRequest = null;
      createForm.reset();
      classes = [classroom, ...classes.filter((item) => item.id !== classroom.id)];
      if (teacher.open) {
        paintClassList();
        chooseClass(classroom);
        setText('teacher-feedback', 'أُنشئ الصف. أرسل رابط الانضمام لطلابك.');
      }
    } catch (error) {
      feedback('teacher-feedback', error);
    } finally { button.disabled = false; }
  });

  $('teacher-refresh').addEventListener('click', () => loadRoster(true));
  $('teacher-copy-invite').addEventListener('click', async () => {
    const invite = $('teacher-invite-url');
    try {
      await navigator.clipboard.writeText(invite.value);
      setText('teacher-feedback', 'نُسخ رابط الانضمام.');
    } catch {
      invite.focus();
      invite.select();
      setText('teacher-feedback', 'حدّدتُ الرابط. انسخه من الحقل.');
    }
  });

  function startClass(enrollment) {
    blockedMembers.delete(enrollment.id);
    authNeeded = false;
    student.close();
    document.dispatchEvent(new CustomEvent('maqalid:class-start', { detail: enrollment }));
  }

  async function openStudent(code = '') {
    if (student.open) return;
    if (code) $('join-code').value = code;
    setText('student-feedback', '');
    $('student-classrooms').hidden = true;
    student.showModal();
    try {
      const { enrollments } = await call('/joined');
      if (!student.open) return;
      $('student-classrooms').hidden = !enrollments.length;
      $('student-class-list').replaceChildren(...enrollments.map((entry) => {
        const button = element('button', entry.classroom + ' · ' + progressText(entry));
        button.type = 'button';
        button.addEventListener('click', () => startClass(entry));
        return button;
      }));
    } catch (error) {
      if (student.open && error?.status === 401) feedback('student-feedback', error);
    }
  }

  $('student-join-open').addEventListener('click', () => openStudent());
  joinForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = joinForm.querySelector('button[type="submit"]');
    if (button.disabled) return;
    button.disabled = true;
    setText('student-feedback', 'جارٍ الانضمام…');
    try {
      const result = await call('/join', { code: $('join-code').value.trim(), nickname: $('join-nickname').value.trim() });
      if (student.open) startClass(result.enrollment);
    } catch (error) {
      feedback('student-feedback', error);
    } finally { button.disabled = false; }
  });

  function syncState() {
    try {
      const stored = JSON.parse(localStorage.getItem(syncKey));
      if (stored?.pending && stored?.sent) memory = stored;
    } catch { /* An open tab can still sync if local storage is blocked. */ }
    return memory;
  }

  function retainSync(state) {
    memory = state;
    try { localStorage.setItem(syncKey, JSON.stringify(state)); } catch { /* Keep the in-memory queue. */ }
  }

  function includesProgress(previous, current) {
    return previous && previous.step >= current.step && (Boolean(previous.completed) || !current.completed);
  }

  function strongerProgress(previous, current) {
    return { step: Math.max(previous?.step ?? 0, current.step), completed: Boolean(previous?.completed || current.completed) };
  }

  function showSyncStatus() {
    const output = $('class-sync-status');
    output.hidden = !currentEnrollment;
    if (!currentEnrollment) return;
    const id = currentEnrollment.memberId;
    const { pending } = syncState();
    const progress = blockedMembers.has(id) || authNeeded ? 'افتح الصف من حسابك لمزامنة التقدّم'
      : pending[id] ? 'التقدّم بانتظار المزامنة' : 'التقدّم متزامن';
    setText('class-sync-status', currentEnrollment.name + ' · ' + progress);
  }

  async function flush() {
    if (flushing || authNeeded || !navigator.onLine) return;
    const snapshot = syncState().pending;
    if (!Object.keys(snapshot).length) return;
    const generation = queueGeneration;
    flushing = true;
    try {
      for (const [memberId, progress] of Object.entries(snapshot)) {
        if (generation !== queueGeneration || authNeeded) break;
        if (blockedMembers.has(memberId)) continue;
        try {
          const result = await call('/progress', { memberId, ...progress });
          if (generation !== queueGeneration) break;
          const state = syncState();
          const stored = { step: result.progress.step, completed: Boolean(result.progress.completedAt) };
          state.sent[memberId] = strongerProgress(state.sent[memberId], stored);
          if (state.pending[memberId] && includesProgress(state.sent[memberId], state.pending[memberId])) delete state.pending[memberId];
          retainSync(state);
        } catch (error) {
          if (error.status === 404) { blockedMembers.add(memberId); continue; }
          if (error.status === 401 || error.status === 403) authNeeded = true;
          break;
        }
      }
    } finally {
      flushing = false;
      showSyncStatus();
    }
  }

  document.addEventListener('maqalid:session', ({ detail }) => {
    currentEnrollment = detail?.enrollment;
    showSyncStatus();
  });
  document.addEventListener('maqalid:step', ({ detail }) => {
    if (detail?.step === 0) {
      currentEnrollment = null;
      showSyncStatus();
    }
  });
  document.addEventListener('maqalid:class-progress', ({ detail }) => {
    const { memberId, step, completed } = detail;
    const state = syncState();
    if (!includesProgress(state.sent[memberId], { step, completed })) {
      state.pending[memberId] = strongerProgress(state.pending[memberId], { step, completed });
      retainSync(state);
    }
    showSyncStatus();
    flush();
  });
  document.addEventListener('maqalid:purge', () => {
    queueGeneration++;
    memory = { pending: {}, sent: {} };
    try { localStorage.removeItem(syncKey); } catch { /* Local storage may be blocked. */ }
  });
  window.addEventListener('online', flush);
  window.addEventListener('storage', (event) => {
    if (event.key !== syncKey) return;
    if (!event.newValue) {
      queueGeneration++;
      memory = { pending: {}, sent: {} };
    }
    showSyncStatus();
  });
  setInterval(() => {
    if (document.hidden) return;
    flush();
    if (teacher.open) loadRoster();
  }, 5000);

  const invite = new URL(location.href).searchParams.get('join')?.trim().toUpperCase();
  if (invite && /^MAQ-[A-HJ-NP-Z2-9]{7}$/.test(invite)) openStudent(invite);
  flush();
})();
