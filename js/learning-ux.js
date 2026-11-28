(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const node = (tag, text = '', className = '') => {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    return element;
  };
  const label = (id, value) => {
    const element = $(id);
    if (element) element.textContent = value;
  };
  const button = (text) => {
    const element = node('button', text);
    element.type = 'button';
    return element;
  };
  const number = new Intl.NumberFormat('ar-u-nu-arab');
  const start = $('start-btn');
  const resume = $('resume-btn');
  const teacherOpen = $('teacher-open');
  const studentOpen = $('student-join-open');
  const judgeOpen = $('welcome-diwan-btn');

  if (start && resume && teacherOpen && studentOpen) {
    const roles = node('section', '', 'learning-roles');
    roles.setAttribute('aria-label', 'اختر طريقة استخدام مَقاليد');
    const intro = node('h2', 'كيف تريد استخدام مَقاليد؟', 'learning-role-heading');
    const grid = node('div', '', 'learning-role-grid');
    const free = node('div', '', 'learning-role learning-role-free');
    const student = node('div', '', 'learning-role');
    const teacher = node('div', '', 'learning-role');
    const existing = start.parentElement;
    const tools = document.querySelector('.welcome-tools');
    const classActions = teacherOpen.parentElement;
    existing.before(roles);
    start.textContent = 'ابدأ التعلّم الحر';
    const originalResume = resume.textContent;
    if (originalResume) resume.textContent = originalResume.replace('استئناف مسيرك', 'تابع درسَك');
    const fresh = $('new-btn');
    if (fresh) fresh.textContent = 'ابدأ تعلّمًا حرًا جديدًا';
    const freeText = node('p', 'تدرّب بمفردك. يمكنك البدء مباشرة.');
    const resumeText = node('p', 'تابع من حيث توقفت في هذا المتصفح.');
    freeText.hidden = !resume.hidden;
    resumeText.hidden = resume.hidden;
    new MutationObserver(() => {
      freeText.hidden = !resume.hidden;
      resumeText.hidden = resume.hidden;
      if (resume.textContent.includes('استئناف مسيرك')) {
        resume.textContent = resume.textContent.replace('استئناف مسيرك', 'تابع درسَك');
      }
    }).observe(resume, { attributes: true, attributeFilter: ['hidden'], childList: true });
    free.append(start, resume, freeText, resumeText);
    if (fresh) free.append(fresh);
    studentOpen.textContent = 'طالب · انضم إلى صف';
    teacherOpen.textContent = 'مدرّس · أنشئ صفًا';
    student.append(studentOpen, node('p', 'إذا أرسل لك المدرّس رابطًا أو رمزًا.'));
    teacher.append(teacherOpen, node('p', 'أنشئ صفًا وشارك الرابط وتابع الطلاب.'));
    grid.append(free, student, teacher);
    roles.append(intro, grid, existing);
    if (tools) roles.after(tools);
    if (!classActions.children.length) classActions.remove();
  }

  if (judgeOpen) judgeOpen.textContent = 'للمحكّمين · معاينة المشروع';
  label('diwan-title', 'معاينة المشروع للمحكّمين');
  label('judge-preview-btn', 'جرّب الدرس من أي خطوة');
  const diwan = $('diwan');
  const records = $('diwan-records');
  if (diwan && records) {
    const intro = diwan.querySelector('.dialog-heading + p');
    if (intro) intro.textContent = 'اختر خطوة لترى كيف يتعلّم الطالب. سجلات التعلّم ومؤشرات العرض متاحة في التفاصيل.';
    const analytics = node('details', '', 'learning-details');
    analytics.append(node('summary', 'سجلات التعلّم ومؤشرات التقييم'));
    records.before(analytics);
    const actions = $('diwan-export')?.parentElement;
    analytics.append(records);
    if (actions) analytics.append(actions);
    diwan.addEventListener('close', () => { analytics.open = false; });
  }

  const steps = [
    null,
    ['تهيئة الدرس', 'ابدأ بهدف بسيط ثم أجب عن سؤالين قصيرين.'],
    ['اعرف مستواك', 'اختر إجابة لكل سؤال. إجاباتك تحدد الشرح الذي ستراه.'],
    ['متى نكرّر؟', 'ابحث عن المهمة التي تعرف عدد مرات تكرارها مسبقًا.'],
    ['احسب الفاتورة', 'أضف الأغراض أولًا، ثم فكّر كيف تكرّر نفس العملية.'],
    ['تتبّع تغيّر القيم', 'راقب رقم الغرض والمجموع. توقّع النتيجة قبل إضافة الغرض الأخير.'],
    ['اكتب وشغّل C++', 'ابدأ بوصف الحل، ثم راجع الرموز وجرّب تشغيله.'],
    ['راجع فهمك', 'اكتشف خطأً في حلقة، ثم تتبّع مثالًا تسير فيه الأرقام تنازليًا.'],
    ['طبّق على مسألة جديدة', 'احسب الناتج النهائي. اكتشف عند أي رقم تتوقف الحلقة.']
  ];

  const card = $('step-title-1')?.closest('[data-card]');
  const setup = $('setup-form');
  const nickname = $('nickname');
  const intention = $('intention');
  const classCode = $('class-code');
  const classLabel = classCode?.closest('label');
  const setupStatus = node('p', '', 'learning-task');
  if (card && setup) {
    const oldIntro = card.querySelector('.intro');
    if (oldIntro) oldIntro.hidden = true;
    card.querySelector('h1').after(
      node('p', 'الدرس الأول · الحلقات التكرارية', 'learning-course'),
      node('p', 'تتبّع حساب فاتورة خطوة بخطوة، ثم جرّب كتابة حلقة تكرار بلغة C++.', 'intro'),
      setupStatus
    );
    const options = node('details', '', 'learning-details');
    options.append(node('summary', 'تخصيص الجلسة'));
    const submit = setup.querySelector('button[type="submit"]');
    if (submit) {
      submit.textContent = 'ابدأ بأسئلة قصيرة';
      setup.insertBefore(options, setup.firstElementChild);
      const editable = new Set([nickname?.closest('.form-grid') || nickname?.closest('label'), intention?.closest('label'),
        setup.querySelector('.duration'), $('focus-setup')?.closest('label')]);
      for (const element of editable) if (element && setup.contains(element)) options.append(element);
      for (const selector of ['.mini-roadmap', '.caption']) {
        const element = setup.querySelector(selector);
        if (element && !options.contains(element)) options.append(element);
      }
    }
    if (nickname) {
      nickname.required = false;
      nickname.placeholder = 'متعلّم';
    }
    if (intention) {
      intention.required = false;
      intention.placeholder = 'أريد أن أفهم متى تتوقّف الحلقة';
    }
    if (classLabel) classLabel.hidden = true;
    setup.addEventListener('submit', () => {
      if (nickname && !nickname.value.trim()) nickname.value = 'متعلّم';
      if (intention && !intention.value.trim()) intention.value = 'أريد أن أفهم متى تتوقّف الحلقة';
    }, { capture: true });
  }

  const invoiceIntro = $('invoice-pain');
  if (invoiceIntro) {
    invoiceIntro.textContent = 'معك فاتورة من أربعة أغراض. ثمن كل غرض ١٠ ريالات.';
    const repeated = invoiceIntro.nextElementSibling;
    if (repeated?.matches('p') && repeated.textContent.includes('يبدأ المجموع من صفر')) repeated.hidden = true;
  }

  const idea = $('idea-form');
  const invoice = $('add-item');
  const panels = idea ? [...idea.querySelectorAll('fieldset.choice-group')] : [];
  const concepts = [
    ['من أين يبدأ المجموع؟', 'تأمّل الفاتورة قبل إضافة أي غرض.', 'المجموع يبدأ من صفر لأننا لم نجمع أي ثمن بعد.'],
    ['متى نتوقف؟', 'راجع أي غرض يجب أن يكون آخر غرض تحسبه.', 'تتوقف العملية بعد حساب ثمن الغرض الرابع.'],
    ['كيف ننتقل للغرض التالي؟', 'فرّق بين زيادة رقم الغرض وزيادة المجموع.', 'يزيد رقم الغرض واحدًا في كل مرة.'],
    ['ما الذي نكرّره مع كل غرض؟', 'فكّر كيف تحتفظ بأثمان الأغراض السابقة.', 'نضيف ثمن الغرض الحالي إلى المجموع.']
  ];
  let renderIdea = () => {};
  const answers = ['zero-first', 'including-fourth', 'next-item', 'add-price'];
  const hasIdea = panels.length === concepts.length && panels.every((panel, i) =>
    Array.from(panel.querySelectorAll('input[type=radio]')).some((radio) => radio.value === answers[i]));
  if (hasIdea && invoice && idea.querySelector('button[type="submit"]')) {
    const status = node('p', '', 'learning-count');
    status.setAttribute('role', 'status');
    const feedback = node('p', '', 'feedback learning-inline-feedback');
    feedback.setAttribute('role', 'status');
    const actions = node('div', '', 'action-row');
    const previous = button('السؤال السابق');
    const verify = button('تحقّق من إجابتي');
    verify.classList.add('primary');
    const submit = idea.querySelector('button[type="submit"]');
    submit.textContent = 'تابع إلى تتبّع القيم';
    panels[0].before(status);
    panels.at(-1).after(feedback, actions);
    actions.append(previous, verify);
    panels.forEach((panel, i) => { panel.querySelector('legend').textContent = concepts[i][0]; });
    const title = idea.querySelector('h2');
    if (title) title.textContent = 'كيف كرّرنا العملية؟';
    const instructions = $('idea-instructions');
    if (instructions) instructions.textContent = 'أضف الأغراض الأربعة، ثم تحقّق من كل فكرة قبل المتابعة.';
    let current = 0;
    let checked = false;
    renderIdea = (focus = false) => {
      const waiting = !invoice.disabled;
      status.textContent = waiting ? 'ابدأ بإضافة الأغراض الأربعة أعلاه.' : 'السؤال ' + number.format(current + 1) + ' من ' + number.format(panels.length);
      panels.forEach((panel, i) => {
        panel.hidden = waiting || i !== current;
        // Hidden radios must not hold up native form validation.
        panel.querySelectorAll('input[type=radio]').forEach((part) => { part.required = !panel.hidden; });
      });
      actions.hidden = waiting;
      previous.hidden = current === 0;
      verify.hidden = current === panels.length - 1 && checked;
      submit.hidden = waiting || current !== panels.length - 1 || !checked;
      verify.textContent = checked ? 'السؤال التالي' : 'تحقّق من إجابتي';
      if (focus && !waiting) panels[current].querySelector('input:checked, input')?.focus();
    };
    function move(index) {
      current = index;
      checked = false;
      feedback.textContent = '';
      renderIdea(true);
    }
    previous.addEventListener('click', () => move(current - 1));
    verify.addEventListener('click', () => {
      if (checked && current < panels.length - 1) return move(current + 1);
      const choice = panels[current].querySelector('input:checked');
      if (!choice) {
        feedback.textContent = 'اختر إجابة أولًا.';
        panels[current].querySelector('input')?.focus();
        return;
      }
      checked = choice.value === answers[current];
      feedback.textContent = concepts[current][checked ? 2 : 1];
      renderIdea();
      if (!checked) {
        // Keep the active exercise within reach when a micro-check fails.
        choice.focus();
      } else if (!submit.hidden) submit.focus({ preventScroll: true });
    });
    idea.addEventListener('change', () => {
      checked = false;
      feedback.textContent = '';
      renderIdea();
    });
    idea.addEventListener('submit', (event) => {
      if (!checked || current !== panels.length - 1) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!invoice.disabled) invoice.focus();
        else verify.click();
      }
    }, { capture: true });
    invoice.addEventListener('click', () => renderIdea());
    document.addEventListener('maqalid:session', () => {
      current = Math.max(0, panels.findIndex((panel, index) =>
        panel.querySelector('input:checked')?.value !== answers[index]));
      checked = false;
      feedback.textContent = '';
      renderIdea();
    });
    renderIdea();
  }

  function renderStep(step) {
    if (!steps[step]) return;
    const [title, task] = steps[step];
    label('step-title-' + step, title);
    const heading = $('step-title-' + step);
    const section = heading?.closest('[data-card]');
    if (heading && section && step !== 1) {
      let cue = section.querySelector('.learning-task');
      if (!cue) {
        cue = node('p', '', 'learning-task');
        heading.after(cue);
      }
      cue.textContent = task;
    }
    const named = $('caravan-current');
    if (named) named.textContent = 'الخطوة ' + number.format(step) + ' من ٨ · ' + title;
    $('step-list')?.querySelectorAll('button').forEach((part, index) => {
      if (steps[index + 1]) part.textContent = (part.disabled ? '🔒 ' : '') + number.format(index + 1) + ' · ' + steps[index + 1][0];
    });
    if (step === 1) {
      setupStatus.textContent = classCode?.readOnly && classCode.value
        ? 'أنت منضمّ إلى صف. ابدأ الدرس، وسيظهر تقدّمك للمدرّس عند المزامنة.'
        : 'أنت في التعلّم الحر. يمكنك البدء مباشرة.';
    }
    if (step === 4) renderIdea();
  }
  document.addEventListener('maqalid:step', (event) => renderStep(Number(event.detail?.step)));
  const existingStep = Number(document.body.dataset.step);
  if (existingStep) renderStep(existingStep);
  label('step-title-1', steps[1][0]);
  label('tab-ar', '١. افهم الحل');
  label('tab-lex', '٢. تعرّف على الرموز');
  label('tab-cpp', '٣. شغّل الكود');
  label('debate-title', 'اكتشف الخطأ');
  label('ifada-title', 'تتبّع الأرقام');
  label('check-debate', 'تحقّق من إجابتي');
  label('check-ifada', 'تحقّق من ترتيب الأرقام');
  label('finish-btn', 'تحقّق من الحل');
  label('mirror-finish', 'شاهد ملخّص تعلّمك');
  const completion = $('completion');
  if (completion) {
    const takeaway = node('p', 'جرّب شرح ما فعلته بصوتك: من أين بدأ العدّاد، ومتى توقّف، وما الذي تكرّر؟', 'learning-task');
    $('mirror-finish')?.before(takeaway);
  }

  const mentorClose = $('mentor-close');
  const mentorForm = $('mentor-form');
  if (mentorClose && mentorForm) {
    const returnToTask = button('العودة للتمرين');
    returnToTask.classList.add('quiet');
    returnToTask.addEventListener('click', () => {
      mentorClose.click();
      const continueLesson = $('ack-understanding');
      if (continueLesson && !continueLesson.hidden) continueLesson.focus();
      else $('btn-did-not-understand')?.focus({ preventScroll: true });
    });
    mentorForm.after(returnToTask);
  }
  label('ack-understanding', 'فهمت، أريد المتابعة');

  const cppInput = $('cpp-code-input');
  const cppRun = $('btn-run-cpp');
  const cppOutput = $('cpp-output');
  if (cppInput && cppRun && cppOutput) {
    const symbols = node('div', '', 'action-row learning-symbols');
    symbols.setAttribute('role', 'group');
    symbols.setAttribute('aria-label', 'إدراج رموز C++');
    for (const symbol of [';', '<=', '++', '+=', '(', ')', '{', '}']) {
      const add = button(symbol);
      add.dir = 'ltr';
      add.setAttribute('aria-label', 'أدرج ' + symbol);
      add.addEventListener('click', () => {
        const { selectionStart, selectionEnd, maxLength, value } = cppInput;
        if (maxLength >= 0 && value.length + symbol.length - (selectionEnd - selectionStart) > maxLength) return;
        cppInput.setRangeText(symbol, selectionStart, selectionEnd, 'end');
        cppInput.dispatchEvent(new Event('input', { bubbles: true }));
        cppInput.focus({ preventScroll: true });
      });
      symbols.append(add);
    }
    (cppInput.closest('label') || cppInput).before(symbols);
    const result = node('p', 'ستظهر المخرجات أو رسالة الخطأ بعد الضغط على «شغّل الكود».', 'caption');
    const heading = node('h3', 'نتيجة التشغيل');
    const jump = button('اذهب إلى سطر الخطأ');
    jump.hidden = true;
    let errorLine = null;
    jump.addEventListener('click', () => {
      const lines = cppInput.value.split('\n');
      if (!errorLine || errorLine > lines.length) return;
      const offset = lines.slice(0, errorLine - 1).reduce((length, line) => length + line.length + 1, 0);
      cppInput.focus();
      cppInput.setSelectionRange(offset, offset + lines[errorLine - 1].length);
    });
    cppOutput.prepend(heading, result);
    cppOutput.append(jump);
    cppOutput.classList.add('learning-run-result');
    cppInput.addEventListener('input', () => {
      result.textContent = 'شغّل الكود مجددًا لتشاهد نتيجة التعديل.';
      delete cppOutput.dataset.learningOutcome;
      jump.hidden = true;
    });
    document.addEventListener('maqalid:session', () => {
      result.textContent = 'شغّل الكود لتشاهد النتيجة.';
      delete cppOutput.dataset.learningOutcome;
      jump.hidden = true;
    });
    document.addEventListener('maqalid:cpp-result', ({ detail }) => {
      if (!detail) return;
      errorLine = detail.error && Number.isInteger(detail.line) && detail.line > 0 ? detail.line : null;
      jump.hidden = !errorLine;
      cppOutput.dataset.learningOutcome = !detail.error && !String(detail.stdout ?? '').trim() ? 'no-output' : 'shown';
      result.textContent = detail.error
        ? 'توقّف التنفيذ بسبب خطأ. اقرأ الرسالة أدناه.'
        : detail.passed
          ? 'أكملت التمرين. تابع إلى مراجعة الفهم.'
          : String(detail.stdout ?? '').trim()
            ? 'شغّل المختبر الكود. قارن النتيجة بمجموع الفاتورة.'
            : 'اكتمل التنفيذ دون طباعة. راجع أمر طباعة المجموع بعد الحلقة.';
    });
  }

  function watchClassroom(dialog, feedback, opener) {
    if (!dialog || !feedback || !opener) return;
    const help = node('div', '', 'learning-class-error');
    const note = node('p');
    const retry = button('أعد تحميل الصفوف');
    help.hidden = true;
    help.append(note, retry);
    feedback.after(help);
    function update() {
      const offline = !navigator.onLine;
      const failed = /تعذّر|تعذر|خطأ في الاتصال|غير متاح/.test(feedback.textContent);
      help.hidden = !dialog.open || (!offline && !failed);
      retry.disabled = offline;
      note.textContent = offline
        ? 'خدمة الصفوف تحتاج اتصالًا بالإنترنت. يمكنك التعلّم الحر أثناء انقطاعه.'
        : 'تعذّر تحميل خدمة الصفوف. أعد المحاولة. إذا استمر الخطأ، أبلغ مسؤول مَقاليد.';
    }
    retry.addEventListener('click', () => {
      // Reuse the original dialog's load handler and keep its form values.
      if (!dialog.open || !navigator.onLine) return;
      dialog.close();
      opener.click();
    });
    new MutationObserver(update).observe(feedback, { childList: true, characterData: true, subtree: true });
    new MutationObserver(update).observe(dialog, { attributes: true, attributeFilter: ['open'] });
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
  }
  watchClassroom($('teacher-dialog'), $('teacher-feedback'), teacherOpen);
  watchClassroom($('student-join-dialog'), $('student-feedback'), studentOpen);
  label('teacher-copy-invite', 'نسخ رابط الدعوة');
  const joinInput = $('join-code');
  $('student-join-form')?.addEventListener('submit', () => {
    if (!joinInput) return;
    const code = joinInput.value.trim().toUpperCase();
    joinInput.value = /^[A-HJ-NP-Z2-9]{7}$/.test(code) ? 'MAQ-' + code : code;
  }, { capture: true });
})();
