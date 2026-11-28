(() => {
  'use strict';

  const mount = document.getElementById('cpp-runner-container');
  if (!mount) return;

  const LIMIT = 1000;
  const SOURCE_LIMIT = 5000;
  const INTEGER_MAX = 2147483647;
  const INTEGER_MIN = -2147483648;
  const STARTER = [
    '#include <iostream>', '', 'int main() {', '    int total = 0;',
    '    for (int i = 1; i <= 4; ++i) {',
    '        total += 0; // ضع ثمن الغرض هنا',
    '    }', '    std::cout << total << std::endl;', '    return 0;', '}'
  ].join('\n');

  class LessonError extends Error {
    constructor(code, line, reason) {
      super(reason);
      this.code = code;
      this.line = line;
    }
  }

  function fail(code, token, reason) { throw new LessonError(code, token?.line || 1, reason); }

  function tokenize(source) {
    if (source.length > SOURCE_LIMIT) fail('source-limit', null, 'أبقِ برنامج التمرين ضمن ٥٠٠٠ محرف.');
    const syntax = /(?:[ \t\r\n]+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*|"(?:[^"\\\n]|\\[^\n])*"|'(?:[^'\\\n]|\\[^\n])'|[A-Za-z_]\w*|[0-9]+|::|<<|<=|>=|==|!=|\+\+|--|\+=|-=|\*=|\/=|%=|&&|\|\||[;(){},=+*%/!<>-])/y;
    const result = [];
    let line = 1;
    let index = 0;
    while (index < source.length) {
      syntax.lastIndex = index;
      const token = syntax.exec(source)?.[0];
      if (source.startsWith('/*', index) && !token?.startsWith('/*')) fail('comment', { line }, 'أغلق التعليق بعلامة النهاية.');
      if (!token) fail('token', { line }, source[index] === '"' ? 'أغلق النص بعلامة اقتباس مزدوجة في السطر نفسه.' : 'رمز غير مدعوم. استعمل أرقامًا لاتينية وأسماءً إنجليزية في الكود.');
      if (!/^\s|^\/[/\*]/.test(token)) result.push({ value: token, line });
      line += (token.match(/\n/g) || []).length;
      index = syntax.lastIndex;
    }
    result.push({ value: '<eof>', line });
    return result;
  }

  const precedence = new Map(Object.entries({ '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 }));
  const reserved = new Set(['int', 'const', 'main', 'for', 'while', 'do', 'cout', 'endl', 'std', 'if', 'else', 'break', 'continue', 'return', 'using', 'namespace', 'true', 'false', 'class', 'void', 'double', 'float', 'char', 'long', 'short', 'bool', 'auto', 'switch', 'case', 'default', 'struct', 'template', 'enum', 'new', 'delete', 'this', 'try', 'throw', 'catch', 'static', 'extern', 'inline', 'operator', 'typedef', 'unsigned', 'signed', 'sizeof', 'public', 'private', 'protected', 'nullptr', 'goto', 'and', 'or', 'not']);
  const isIdentifier = (value) => /^[A-Za-z_]\w*$/.test(value) && !reserved.has(value);

  class Parser {
    constructor(tokens) {
      this.tokens = tokens;
      this.index = 0;
      this.depth = 0;
      this.loopDepth = 0;
      this.inMain = false;
      this.included = false;
      this.usingStd = false;
      this.takesMain = tokens.some((token, i) => token.value === 'int' && tokens[i + 1]?.value === 'main');
    }

    get token() { return this.tokens[this.index]; }
    peek() { return this.token.value; }
    take() { return this.tokens[this.index++]; }
    match(value) { if (this.peek() !== value) return false; this.take(); return true; }
    expect(value, reason) {
      const token = this.token;
      if (!this.match(value)) fail('syntax', token, reason || 'توقّع المحاكي الرمز ' + value + ' هنا.');
      return token;
    }
    identifier() {
      const token = this.token;
      if (!isIdentifier(token.value)) fail('identifier', token, 'اختر اسمًا صالحًا لمتغيّر.');
      return this.take();
    }
    bounded(action) {
      if (++this.depth > 75) fail('complexity', this.token, 'عمق الأقواس أو التعبيرات كبير على مختبر هذا الدرس.');
      try { return action(); }
      finally { this.depth--; }
    }
    parse() {
      while (this.peek().startsWith('#') || this.peek() === 'using') {
        if (this.peek().startsWith('#')) {
          const header = this.take();
          if (!/^#\s*include\s*<iostream>\s*(?:\/\/.*)?$/.test(header.value)) fail('header', header, 'يدعم المختبر ترويسة الإدخال والإخراج القياسية وحدها.');
          this.included = true;
        } else {
          this.take();
          this.expect('namespace');
          this.expect('std');
          this.semicolon();
          this.usingStd = true;
        }
      }
      if (this.takesMain) {
        this.expect('int', 'ابدأ البرنامج الكامل بتعريف الدالة الرئيسية من نوع عدد صحيح.');
        this.expect('main');
        this.expect('(');
        this.expect(')', 'اترك قوسي الدالة الرئيسية فارغين في تمرين الفاتورة.');
        this.inMain = true;
        const body = this.block();
        this.expect('<eof>', 'توجد تعليمات إضافية خارج الدالة الرئيسية.');
        return body;
      }
      const body = [];
      while (this.peek() !== '<eof>') body.push(this.statement());
      return body;
    }
    semicolon() { this.expect(';', 'أضف الفاصلة المنقوطة (;) في نهاية التعليمة أو بين أجزاء الحلقة.'); }
    block() {
      this.expect('{', 'افتح جسم الدالة أو الحلقة بقوس معقوف.');
      const body = [];
      while (!this.match('}')) {
        if (this.peek() === '<eof>') fail('brace', this.token, 'أغلق جسم الدالة أو الحلقة بقوس معقوف.');
        body.push(this.statement());
      }
      return body;
    }
    statement() { return this.bounded(() => this.parseStatement()); }
    parseStatement() {
      const token = this.token;
      switch (this.peek()) {
        case ';': this.take(); return { kind: 'empty', token };
        case '{': return { kind: 'block', token, body: this.block() };
        case 'for': return this.forLoop();
        case 'if': return this.ifStatement();
        case 'int':
        case 'const': {
          const statement = this.declaration();
          this.semicolon();
          return statement;
        }
        case 'cout':
        case 'std': return this.output();
        case 'break':
        case 'continue': {
          const type = this.take().value;
          if (!this.loopDepth) fail('control', token, 'ضع هذه التعليمة داخل الحلقة.');
          this.semicolon();
          return { kind: type, token };
        }
        case 'return': {
          this.take();
          if (!this.inMain) fail('return', token, 'تُكتب تعليمة الإرجاع داخل الدالة الرئيسية.');
          const expression = this.expression();
          this.semicolon();
          return { kind: 'return', token, expression };
        }
        default: {
          if (!isIdentifier(this.peek()) && !['++', '--'].includes(this.peek())) fail('statement', token, 'هذه التعليمة خارج نطاق المختبر. استخدم تعريف عدد صحيح، أو حلقة، أو تعليمة جمع أو طباعة.');
          const statement = this.update();
          this.semicolon();
          return statement;
        }
      }
    }
    declaration() {
      const constant = this.match('const');
      const token = this.expect('int');
      const items = [];
      do {
        const name = this.identifier();
        const expression = this.match('=') ? this.expression() : null;
        if (constant && !expression) fail('const-init', name, 'أعطِ الثابت قيمة عند تعريفه.');
        items.push({ name, expression });
      } while (this.match(','));
      return { kind: 'declaration', token, items, constant };
    }
    update() {
      const token = this.token;
      if (this.match('++') || this.match('--')) return { kind: 'update', token, name: this.identifier(), operator: token.value, expression: null };
      const name = this.identifier();
      const operator = this.token;
      if (!['=', '+=', '-=', '*=', '/=', '%=', '++', '--'].includes(operator.value)) fail('assignment', operator, 'حدّد كيف تتغيّر قيمة المتغير، مثل الإسناد أو الزيادة.');
      this.take();
      const expression = operator.value.length === 2 && ['++', '--'].includes(operator.value) ? null : this.expression();
      return { kind: 'update', token, name, operator: operator.value, expression };
    }
    forLoop() {
      const token = this.expect('for');
      this.expect('(', 'افتح قوس الحلقة قبل جزء البداية.');
      let init = null;
      if (this.peek() !== ';') init = ['int', 'const'].includes(this.peek()) ? this.declaration() : this.update();
      this.semicolon();
      const test = this.peek() !== ';' ? this.expression() : null;
      this.semicolon();
      const update = this.peek() !== ')' ? this.update() : null;
      this.expect(')', 'أغلق قوس الحلقة بعد جزء التحديث.');
      this.loopDepth++;
      const body = this.statement();
      this.loopDepth--;
      return { kind: 'for', token, init, test, update, body };
    }
    ifStatement() {
      const token = this.expect('if');
      this.expect('(');
      const test = this.expression();
      this.expect(')');
      const yes = this.statement();
      const no = this.match('else') ? this.statement() : null;
      return { kind: 'if', token, test, yes, no };
    }
    output() {
      const token = this.token;
      const qualified = this.match('std');
      if (qualified) this.expect('::', 'اكتب النقطتين المزدوجتين بعد اسم النطاق.');
      this.expect('cout', 'يدعم المختبر مجرى الإخراج القياسي.');
      if (this.takesMain && !this.included) fail('iostream', token, 'أضف ترويسة iostream أعلى البرنامج.');
      if (this.takesMain && !qualified && !this.usingStd) fail('namespace', token, 'أضف بادئة std:: قبل cout أو صرّح باستخدام نطاق std.');
      this.expect('<<', 'استعمل عامل الإخراج (<<) قبل القيمة المراد طباعتها.');
      const parts = [];
      do {
        const part = this.token;
        if (/^["']/.test(part.value)) {
          this.take();
          const text = part.value.slice(1, -1).replace(/\\(.)/g, (_, escape) => {
            const allowed = { n: '\n', t: '\t', r: '\r', '"': '"', "'": "'", '\\': '\\', '0': '\0' };
            if (!(escape in allowed)) fail('escape', part, 'صيغة الهروب داخل النص غير مدعومة.');
            return allowed[escape];
          });
          parts.push({ kind: 'text', text });
        } else if (part.value === 'endl' || part.value === 'std') {
          if (this.match('std')) { this.expect('::'); this.expect('endl'); }
          else {
            this.take();
            if (this.takesMain && !this.usingStd) fail('namespace', part, 'أضف بادئة std:: قبل endl.');
          }
          parts.push({ kind: 'text', text: '\n' });
        } else {
          parts.push(this.expression());
        }
      } while (this.match('<<'));
      this.semicolon();
      return { kind: 'output', token, parts };
    }
    expression(minimum = 0) {
      return this.bounded(() => {
        const token = this.token;
        let left;
        if (this.match('(')) {
          left = this.expression();
          this.expect(')');
        } else if (['+', '-', '!'].includes(this.peek())) {
          this.take();
          left = { kind: 'unary', token, expression: this.expression(7) };
        } else if (/^[0-9]+$/.test(this.peek())) {
          this.take();
          const raw = token.value;
          if (/^0[0-9]+$/.test(raw) && /[89]/.test(raw)) fail('octal', token, 'اكتب العدد العشري دون صفر زائد في بدايته.');
          left = { kind: 'number', token, value: raw.length > 1 && raw[0] === '0' ? parseInt(raw, 8) : Number(raw) };
        } else if (this.peek() === 'true' || this.peek() === 'false') {
          this.take();
          left = { kind: 'number', token, value: token.value === 'true' ? 1 : 0 };
        } else {
          left = { kind: 'name', token: this.identifier() };
        }
        while (precedence.has(this.peek()) && precedence.get(this.peek()) >= minimum) {
          const operator = this.take();
          const right = this.expression(precedence.get(operator.value) + 1);
          left = { kind: 'binary', token: operator, left, right };
        }
        return left;
      });
    }
  }

  function integer(value, token) {
    if (!Number.isInteger(value) || value < INTEGER_MIN || value > INTEGER_MAX) fail('overflow', token, 'الناتج خارج مجال العدد الصحيح ذي ٣٢ بت. راجع قيم المتغيرات.');
    return value;
  }

  function binary(op, a, b, token) {
    if ((op === '/' || op === '%') && b === 0) fail('division', token, 'لا يمكن القسمة على صفر. راجع المقسوم عليه.');
    switch (op) {
      case '+': return integer(a + b, token);
      case '-': return integer(a - b, token);
      case '*': return integer(a * b, token);
      case '/': return integer(Math.trunc(a / b), token);
      case '%':
        if (a === INTEGER_MIN && b === -1) fail('overflow', token, 'هذه القسمة تتجاوز مجال العدد الصحيح.');
        return a % b;
      case '==': return Number(a === b);
      case '!=': return Number(a !== b);
      case '<': return Number(a < b);
      case '<=': return Number(a <= b);
      case '>': return Number(a > b);
      case '>=': return Number(a >= b);
      case '&&': return Number(Boolean(a && b));
      case '||': return Number(Boolean(a || b));
      default: fail('operator', token, 'العامل الحسابي غير مدعوم.');
    }
  }

  class Execution {
    constructor() {
      this.scopes = [new Map()];
      this.iterations = 0;
      this.operations = 0;
      this.stdout = '';
      this.answerVariables = new Set();
      this.successfulAccumulators = new Set();
    }
    spend(token) {
      if (++this.operations > 100_000) fail('work-limit', token, 'أوقف المختبر تنفيذ هذا البرنامج الطويل. بسّط عمل كل دورة.');
    }
    scope(action) {
      this.scopes.push(new Map());
      try { return action(); }
      finally { this.scopes.pop(); }
    }
    variable(token) {
      for (let i = this.scopes.length - 1; i >= 0; i--) {
        const match = this.scopes[i].get(token.value);
        if (match) return match;
      }
      fail('undefined', token, 'المتغير «' + token.value + '» غير معرّف في هذا الموضع. عرّفه قبل استخدامه وتحقق من نطاقه.');
    }
    read(cell, token) {
      if (cell.value === null) fail('uninitialized', token, 'المتغير «' + token.value + '» بلا قيمة بداية. هيّئه قبل قراءة قيمته.');
      return cell.value;
    }
    expression(node, depth = 0) {
      if (depth > 120) fail('complexity', node.token, 'قسّم التعبير الطويل إلى تعليمات أصغر.');
      this.spend(node.token);
      if (node.kind === 'number') return integer(node.value, node.token);
      if (node.kind === 'name') return this.read(this.variable(node.token), node.token);
      if (node.kind === 'unary') {
        if (node.token.value === '-' && node.expression.kind === 'number' && node.expression.value === -INTEGER_MIN) return INTEGER_MIN;
        const value = this.expression(node.expression, depth + 1);
        if (node.token.value === '!') return Number(!value);
        return integer(node.token.value === '-' ? -value : value, node.token);
      }
      const operator = node.token.value;
      const left = this.expression(node.left, depth + 1);
      if (operator === '&&' && !left) return 0;
      if (operator === '||' && left) return 1;
      return binary(operator, left, this.expression(node.right, depth + 1), node.token);
    }
    block(statements) {
      for (const statement of statements) {
        const signal = this.execute(statement);
        if (signal) return signal;
      }
      return null;
    }
    execute(node) {
      this.spend(node.token);
      switch (node.kind) {
        case 'empty': return null;
        case 'block': return this.scope(() => this.block(node.body));
        case 'if': {
          const branch = this.expression(node.test) ? node.yes : node.no;
          return branch ? this.scope(() => this.execute(branch)) : null;
        }
        case 'for': return this.loop(node);
        case 'declaration': {
          const scope = this.scopes[this.scopes.length - 1];
          for (const { name, expression } of node.items) {
            if (scope.has(name.value)) fail('redeclare', name, 'الاسم «' + name.value + '» معرّف في النطاق نفسه.');
            const cell = { value: null, constant: node.constant };
            scope.set(name.value, cell);
            if (expression) cell.value = this.expression(expression);
          }
          return null;
        }
        case 'update': {
          const cell = this.variable(node.name);
          if (cell.constant) fail('const-write', node.name, 'لا يمكن تغيير قيمة متغير ثابت.');
          const amount = node.expression ? this.expression(node.expression) : 1;
          if (node.operator === '=') cell.value = amount;
          else cell.value = binary(node.operator[0], this.read(cell, node.name), amount, node.token);
          return null;
        }
        case 'output': {
          for (const part of node.parts) {
            if (part.kind === 'text') this.stdout += part.text;
            else {
              this.stdout += String(this.expression(part));
              if (part.kind === 'name') this.answerVariables.add(this.variable(part.token));
            }
            if (this.stdout.length > 8192) fail('output-limit', node.token, 'الإخراج طويل جدًا. اطبع المجموع مرة واحدة بعد انتهاء الحلقة.');
          }
          return null;
        }
        case 'return': this.expression(node.expression); return 'return';
        default: return node.kind;
      }
    }
    loop(node) {
      return this.scope(() => {
        if (node.init) this.execute(node.init);
        let count = 0;
        const candidates = [...this.scopes.slice(0, -1).flatMap((scope) => [...scope.values()])].filter((cell) => cell.value === 0 && !cell.constant);
        let remaining = candidates;
        while (!node.test || this.expression(node.test)) {
          if (this.iterations >= LIMIT) fail('iteration-limit', node.token, 'أوقف حارس الحلقات التنفيذ عند ١٠٠٠ دورة. افحص شرط الاستمرار وتحديث العدّاد.');
          this.iterations++;
          count++;
          const signal = this.scope(() => this.execute(node.body));
          remaining = remaining.filter((cell) => cell.value === count * 10);
          if (signal === 'return') return signal;
          if (signal === 'break') break;
          if (node.update) this.execute(node.update);
        }
        if (count === 4) remaining.forEach((cell) => this.successfulAccumulators.add(cell));
        return null;
      });
    }
  }

  function simulate(code) {
    const execution = new Execution();
    try {
      const body = new Parser(tokenize(code)).parse();
      if (!body.length) fail('empty', null, 'اكتب تعليمات التمرين في المحرّر، ثم جرّب التشغيل.');
      execution.block(body);
      const printedAccumulator = [...execution.answerVariables].some((cell) => execution.successfulAccumulators.has(cell));
      const passed = /^40$/.test(execution.stdout.trim()) && printedAccumulator;
      return { passed, stdout: execution.stdout, iterations: execution.iterations, error: null, line: null };
    } catch (error) {
      return {
        passed: false,
        stdout: execution.stdout,
        iterations: execution.iterations,
        error: error instanceof LessonError ? error.code : 'simulator',
        line: error instanceof LessonError ? error.line : null,
        message: error instanceof LessonError ? error.message : 'تعذّر متابعة المحاكاة. بسّط الكود وجرّب مرة أخرى.'
      };
    }
  }

  const create = (tag, text = '', className = '') => {
    const el = document.createElement(tag);
    el.textContent = text;
    if (className) el.className = className;
    return el;
  };
  const instructions = create('p', 'عدّل البرنامج ليحسب ثمن الأغراض الأربعة. يُنفّذ المختبر محاكاة محلية للأعداد الصحيحة والحلقات والطباعة. للتقدّم، اطبع متغير المجموع بعد انتهاء الدورة الرابعة.');
  const label = create('label', 'كود فاتورة الشراء');
  label.htmlFor = 'cpp-code-input';
  const input = create('textarea', '', 'cpp-editor');
  input.id = 'cpp-code-input';
  input.dir = 'ltr';
  input.rows = 10;
  input.maxLength = SOURCE_LIMIT;
  input.spellcheck = false;
  input.autocapitalize = 'off';
  input.autocomplete = 'off';
  input.value = STARTER;
  label.append(input);
  const actions = create('div', '', 'action-row');
  const run = create('button', 'شغّل الكود', 'primary');
  run.type = 'button';
  run.id = 'btn-run-cpp';
  const restore = create('button', 'استعد كود البداية');
  restore.type = 'button';
  actions.append(run, restore);
  const result = create('div', '', 'cpp-result');
  result.id = 'cpp-output';
  result.setAttribute('aria-live', 'polite');
  const outcome = create('p', '', 'feedback');
  const stdout = create('pre', '', 'cpp-stdout');
  stdout.dir = 'ltr';
  stdout.setAttribute('aria-label', 'الإخراج النصّي');
  const count = create('p', '', 'caption');
  result.append(outcome, stdout, count);
  mount.replaceChildren(instructions, label, actions, result);

  const digits = new Intl.NumberFormat('ar-u-nu-arab', { useGrouping: false });
  const emit = (type, detail) => document.dispatchEvent(new CustomEvent('maqalid:' + type, { detail }));
  function clear(passed = false) {
    outcome.textContent = passed ? 'نجحت المحاكاة في جلسة محفوظة. يمكنك إعادة تشغيل الكود.' : '';
    stdout.textContent = '';
    stdout.hidden = true;
    count.textContent = '';
    result.dataset.error = 'false';
  }
  function edited() {
    clear();
    emit('cpp-edit', { code: input.value });
  }
  input.addEventListener('input', edited);
  restore.addEventListener('click', () => { input.value = STARTER; edited(); input.focus(); });
  function runCode() {
    const code = input.value;
    const feedback = simulate(code);
    outcome.textContent = feedback.error
      ? (feedback.line === null ? '' : 'السطر ' + digits.format(feedback.line) + ' — ') + feedback.message
      : feedback.passed ? 'حُسبت الفاتورة بأربع دورات وطُبع المجموع الصحيح.' : 'اكتمل التشغيل. تأكّد أن المجموع يبدأ من صفر، ويزداد عشرة في كل دورة، ثم يُطبع بعد الرابعة.';
    result.dataset.error = String(Boolean(feedback.error));
    stdout.textContent = feedback.stdout;
    stdout.hidden = !feedback.stdout;
    count.textContent = 'دورات التنفيذ: ' + digits.format(feedback.iterations);
    const attempted = Boolean(code.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '').trim());
    emit('cpp-result', { code, attempted, ...feedback });
  }
  run.addEventListener('click', runCode);
  input.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); runCode(); }
  });
  document.addEventListener('maqalid:session', ({ detail }) => {
    input.value = typeof detail?.code === 'string' ? detail.code : STARTER;
    clear(Boolean(detail?.cppPassed));
  });
  document.addEventListener('maqalid:purge', () => { input.value = STARTER; clear(); });
  clear();
})();
