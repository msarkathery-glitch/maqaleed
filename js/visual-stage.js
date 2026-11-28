(() => {
  'use strict';

  const stage = document.getElementById('visual-stage-container');
  const controls = document.getElementById('visual-controls');
  if (!stage || !controls) return;

  const announce = (type, detail) => document.dispatchEvent(new CustomEvent('maqalid:' + type, { detail }));
  const node = (tag, text = '', className = '') => {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    return element;
  };
  const digits = new Intl.NumberFormat('ar-u-nu-arab', { useGrouping: false });
  const checkpoints = [
    { item: 1, total: 0, gate: 'لم تُفحص', highlight: [0, 1], pointer: 0, text: 'نبدأ بالغرض الأول، والمجموع صفر.' },
    { item: 1, total: 0, gate: 'مفتوحة', highlight: [2], pointer: 1, text: 'رقم الغرض الأول ضمن الأغراض الأربعة. نستمر.' },
    { item: 1, total: 10, gate: 'مفتوحة', highlight: [1], pointer: 2, text: 'أضفنا عشرة ريالات، فصار المجموع عشرة.' },
    { item: 2, total: 10, gate: 'مفتوحة', highlight: [0, 2], pointer: 3, text: 'انتقلنا إلى الغرض الثاني. بوابة الاستمرار مفتوحة.' },
    { item: 2, total: 20, gate: 'مفتوحة', highlight: [1], pointer: 2, text: 'أضفنا ثمن الغرض الثاني، فصار المجموع عشرين ريالًا.' },
    { item: 3, total: 20, gate: 'مفتوحة', highlight: [0, 2], pointer: 3, text: 'انتقلنا إلى الغرض الثالث. ما زال رقمه ضمن النطاق.' },
    { item: 3, total: 30, gate: 'مفتوحة', highlight: [1], pointer: 2, text: 'أضفنا ثمن الغرض الثالث، فصار المجموع ثلاثين ريالًا.' },
    { item: 4, total: 30, gate: 'مفتوحة', highlight: [0, 2], pointer: 1, text: 'وصلنا إلى الغرض الرابع. توقّع المجموع التالي قبل حساب ثمنه.' },
    { item: 4, total: 40, gate: 'مفتوحة', highlight: [1], pointer: 2, text: 'أضفنا ثمن الغرض الرابع، فصار المجموع أربعين ريالًا.' },
    { item: 5, total: 40, gate: 'مغلقة', highlight: [0, 2], pointer: 4, text: 'صار العدّاد خمسة. أُغلقت بوابة الاستمرار وبقي المجموع أربعين ريالًا.' }
  ];
  const predictionPhase = 7;
  const endPhase = checkpoints.length - 1;

  let phase = 0;
  let predicted = false;
  let voiceSync = false;
  let active = false;
  let playing = false;
  let timer;
  let generation = 0;

  const cells = node('div', '', 'ram-cells');
  const panels = [['الغرض', '0x7ffee1'], ['المجموع', '0x7ffee5'], ['بوابة الاستمرار', null]].map(([title, address]) => {
    const cell = node('section', '', 'ram-cell');
    const value = node('output');
    value.setAttribute('aria-label', title);
    cell.append(node('h2', title));
    if (address) {
      const location = node('bdi', address, 'address');
      location.dir = 'ltr';
      cell.append(location);
    }
    cell.append(value);
    cells.append(cell);
    return { cell, value };
  });

  const pointer = node('ol', '', 'ram-pointer');
  pointer.setAttribute('aria-label', 'مؤشر التنفيذ');
  ['البداية', 'الفحص', 'الجمع', 'الانتقال', 'التوقف'].forEach((label) => pointer.append(node('li', label)));
  const status = node('p', '', 'ram-message');
  status.setAttribute('role', 'status');
  stage.replaceChildren(cells, pointer, status);

  function button(text, action) {
    const control = node('button', text);
    control.type = 'button';
    control.addEventListener('click', action);
    return control;
  }

  const toolbar = node('div', '', 'action-row');
  const play = button('شغّل التتبّع', () => playing ? pause(true) : begin());
  const stepOnce = button('تقدّم حركةً', () => {
    pause(true);
    move(false);
  });
  const reset = button('أعد التتبّع', () => {
    pause(true);
    phase = 0;
    predicted = false;
    clearPrediction();
    draw(true);
  });
  const voice = button('🔊 مزامنة الصوت', () => {
    voiceSync = !voiceSync;
    voice.setAttribute('aria-pressed', String(voiceSync));
    if (playing) {
      stopScheduled(true);
      narrate(true);
    } else if (voiceSync) narrate(false);
    else announce('stop-speech', { source: 'visual' });
    save();
  });
  voice.setAttribute('aria-pressed', 'false');
  toolbar.append(play, stepOnce, reset, voice);

  const prediction = node('form', '', 'predict-form');
  const label = node('label', 'توقّع القيمة التالية للمجموع بالريال');
  const entry = node('input');
  entry.setAttribute('aria-describedby', 'visual-prediction-feedback');
  entry.inputMode = 'numeric';
  entry.maxLength = 12;
  entry.required = true;
  label.append(entry);
  const submit = node('button', 'تحقّق من توقّعي');
  submit.type = 'submit';
  const feedback = node('p', '', 'feedback');
  feedback.id = 'visual-prediction-feedback';
  feedback.setAttribute('role', 'status');
  prediction.append(label, submit, feedback);
  controls.replaceChildren(toolbar, prediction);

  function blocked() { return phase === predictionPhase && !predicted; }

  function clearPrediction() {
    prediction.reset();
    feedback.textContent = '';
  }

  function save() {
    if (active) announce('visual-progress', { state: { phase, predicted, voiceSync }, passed: predicted && phase === endPhase });
  }

  function draw(notify) {
    const frame = checkpoints[phase];
    const values = [digits.format(frame.item), digits.format(frame.total) + ' ريال', frame.gate];
    panels.forEach(({ cell, value }, index) => {
      if (value.textContent !== values[index]) value.textContent = values[index];
      cell.classList.toggle('lit', frame.highlight.includes(index));
    });
    [...pointer.children].forEach((segment, index) => {
      if (index === frame.pointer) segment.setAttribute('aria-current', 'step');
      else segment.removeAttribute('aria-current');
    });
    status.textContent = frame.text;
    prediction.hidden = phase !== predictionPhase;
    submit.disabled = predicted;
    entry.readOnly = predicted;
    if (predicted && phase === predictionPhase && !feedback.textContent) {
      entry.value = '٤٠';
      feedback.textContent = 'أحسنت. تابع التتبّع لترى النتيجة في الذاكرة.';
    }
    play.textContent = playing ? 'أوقف مؤقتًا' : 'شغّل التتبّع';
    play.disabled = blocked() || phase === endPhase;
    stepOnce.disabled = play.disabled;
    voice.setAttribute('aria-pressed', String(voiceSync));
    if (notify) save();
  }

  function stopScheduled(cancelVoice) {
    generation++;
    clearTimeout(timer);
    if (cancelVoice) announce('stop-speech', { source: 'visual' });
  }

  function pause(cancelVoice) {
    playing = false;
    stopScheduled(cancelVoice);
    draw(false);
  }

  function narrate(chain) {
    const ticket = ++generation;
    const next = () => {
      if (ticket !== generation || !playing || !active) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (ticket === generation && playing && active) move(true);
      }, voiceSync ? 460 : 1080);
    };
    if (!voiceSync) { if (chain) next(); return; }
    if (chain) timer = setTimeout(next, 14_000);
    announce('speak', { source: 'visual', text: checkpoints[phase].text, track: 'visual-' + phase, done: chain ? next : null });
  }

  function move(chain) {
    if (!active || blocked() || phase >= endPhase) return;
    phase++;
    if (blocked() || phase === endPhase) playing = false;
    draw(true);
    narrate(chain && playing);
    if (blocked()) entry.focus({ preventScroll: false });
  }

  function begin() {
    if (blocked() || phase >= endPhase) return;
    playing = true;
    draw(false);
    narrate(true);
  }

  prediction.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!active || !blocked()) return;
    const answer = entry.value.trim().replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
    if (!/^\d+$/.test(answer)) {
      feedback.textContent = 'اكتب قيمة عددية للمجموع.';
      return;
    }
    announce('visual-attempt');
    if (Number(answer) !== 40) {
      feedback.textContent = 'ارجع إلى المجموع الحالي، ثم فكّر في ثمن الغرض الذي لم يُضف بعد.';
      return;
    }
    predicted = true;
    draw(true);
    play.focus();
  });

  document.addEventListener('maqalid:session', ({ detail }) => {
    pause(true);
    const from = detail?.visual;
    phase = Math.max(0, Math.min(endPhase, Math.trunc(Number(from?.phase) || 0)));
    predicted = Boolean(from?.predicted || (phase > predictionPhase && detail?.visualPassed));
    if (!predicted) phase = Math.min(phase, predictionPhase);
    voiceSync = Boolean(from?.voiceSync);
    clearPrediction();
    draw(false);
  });
  document.addEventListener('maqalid:step', ({ detail }) => {
    active = Number(detail?.step) === 5;
    if (!active) pause(true);
  });
  document.addEventListener('maqalid:purge', () => {
    pause(true);
    phase = 0;
    predicted = false;
    voiceSync = false;
    clearPrediction();
    draw(false);
  });
  draw(false);
})();
