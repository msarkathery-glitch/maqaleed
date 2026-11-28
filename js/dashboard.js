(() => {
  'use strict';

  const panel = document.getElementById('diwan');
  const content = document.getElementById('diwan-records');
  const simulate = document.getElementById('simulate-retention');
  if (!panel || !content || !simulate) return;

  const KEY = 'maqalid_sessions_v1';
  const dates = new Intl.DateTimeFormat('ar', { dateStyle: 'medium', timeStyle: 'short' });
  const number = new Intl.NumberFormat('ar-u-nu-arab', { useGrouping: false });
  const axes = { init: 'البداية', condition: 'شرط الاستمرار', increment: 'مقدار الزيادة', trace: 'تتبّع التنفيذ', enrichment: 'مسار متقدم — لا توجد فجوة تشخيصية' };
  const samples = [
    { id: 'sample-01', nickname: 'نموذج: نورة', step: 8, level: 'intermediate', weakPoint: 'enrichment', weakPoints: [], completedAt: 1770721200000, metrics: { cppRuns: 2, transferAttempts: 1 }, retention: { dueAt: 1770980400000, passed: true, submittedAt: 1770984000000 } },
    { id: 'sample-02', nickname: 'نموذج: تميم', step: 8, level: 'beginner', weakPoint: 'condition', completedAt: 1770894000000, metrics: { cppRuns: 4, transferAttempts: 2 }, retention: { dueAt: 1771153200000 } },
    { id: 'sample-03', nickname: 'نموذج: لُجين', step: 5, level: 'beginner', weakPoint: 'increment', metrics: { cppRuns: 0, transferAttempts: 0 } }
  ];

  function read() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      const list = Array.isArray(raw) ? raw : raw?.sessions;
      return Array.isArray(list) ? list.filter((entry) => entry && typeof entry === 'object') : [];
    } catch { return []; }
  }

  function node(tag, text = '', className = '') {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function status(record) {
    if (!record.completedAt) return 'الرحلة مستمرة، الخطوة ' + number.format(Number(record.step) || 1);
    if (record.retention?.submittedAt) return record.retention.passed ? 'اختبار الاستبقاء ناجح' : 'أُجيب اختبار الاستبقاء ويحتاج إلى مراجعة';
    if (Number.isFinite(record.retention?.dueAt)) {
      return record.retention.dueAt <= Date.now() ? 'اختبار الاستبقاء متاح' : 'يفتح الاختبار في ' + dates.format(record.retention.dueAt);
    }
    return 'رحلة مكتملة';
  }

  function diagnosticLabel(record) {
    if (record.weakPoint === 'enrichment' || (record.level === 'intermediate' && Array.isArray(record.diagnostic)
      && record.diagnostic.length === 2 && record.diagnostic.every((answer) => answer === 'correct'))) return axes.enrichment;
    const gaps = (Array.isArray(record.weakPoints) ? record.weakPoints : [record.weakPoint]).filter((axis) => Object.hasOwn(axes, axis));
    return gaps.map((axis) => axes[axis]).join('، ') || 'محور التدريب قيد التحديد';
  }

  function render() {
    content.replaceChildren();
    const heading = node('h3', 'سجلات فعلية');
    const actual = read().sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
    const rows = (records) => {
      const grid = node('div', '', 'diwan-list');
      for (const record of records) {
        const card = node('article', '', 'diwan-record');
        const label = record.nickname || record.name || 'متعلّم';
        const level = record.level === 'intermediate' ? 'متوسط' : record.level === 'beginner' ? 'مبتدئ' : 'قيد التشخيص';
        card.append(
          node('h3', label),
          node('p', status(record)),
          node('p', level + ' · ' + diagnosticLabel(record)),
          node('p', 'تشغيلات المختبر ' + number.format(Number(record.metrics?.cppRuns) || 0) + ' · محاولات النقل ' + number.format(Number(record.metrics?.transferAttempts) || 0))
        );
        grid.append(card);
      }
      return grid;
    };
    content.append(heading, actual.length ? rows(actual) : node('p', 'لا توجد سجلات تعلّم في هذا المتصفح.', 'muted'));
    content.append(node('h3', 'ثلاثة سجلات نموذجية'), rows(samples));
  }

  function open() {
    render();
    document.getElementById('diwan-feedback').textContent = '';
    if (!panel.open) panel.showModal();
  }

  function useHash() {
    if (location.hash === '#diwan') open();
    else if (panel.open) panel.close();
  }

  document.getElementById('welcome-diwan-btn')?.addEventListener('click', open);
  document.getElementById('judge-preview-btn')?.addEventListener('click', () => {
    if (panel.open) panel.close();
    document.dispatchEvent(new CustomEvent('maqalid:judge-preview'));
  });
  window.addEventListener('hashchange', useHash);
  window.addEventListener('storage', (event) => { if ((event.key === KEY || event.key === null) && panel.open) render(); });
  document.addEventListener('maqalid:records', () => { if (panel.open) render(); });
  document.addEventListener('keydown', (event) => {
    if (!event.ctrlKey || !event.shiftKey || event.key.toLowerCase() !== 'd') return;
    event.preventDefault();
    if (event.repeat) return;
    if (panel.open) panel.close();
    else open();
  });
  panel.addEventListener('close', () => {
    if (location.hash === '#diwan') {
      const url = new URL(location.href);
      url.hash = '';
      try { history.replaceState(history.state, '', url); } catch { location.hash = ''; }
    }
  });

  simulate.addEventListener('click', () => {
    const sample = samples[1];
    const recent = read().filter((record) => record.id && record.completedAt && !record.retention?.submittedAt)
      .sort((a, b) => b.completedAt - a.completedAt)[0];
    document.getElementById('diwan-feedback').textContent = 'فُتح اختبار الأيام الثلاثة للمراجعة.';
    document.dispatchEvent(new CustomEvent('maqalid:retention-preview', { detail: { id: recent?.id, sample } }));
  });

  document.getElementById('diwan-export')?.addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ sessions: read() }, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'maqalid-diwan.json';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  useHash();
})();
