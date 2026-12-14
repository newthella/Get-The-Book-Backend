const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const collectionPath = path.join(__dirname, '../../../docs/testing/get-the-book.postman_collection.json');
const legacyEnvironmentPath = path.join(__dirname, '../../../docs/testing/get-the-book.postman_environment.json');
const collection = JSON.parse(fs.readFileSync(collectionPath));
const guard = collection.event[0].script.exec.join('\n');

function evaluateGuard({ origin = 'http://127.0.0.1:3000', database = 'get_the_book_test', key = 'local-test-only-key-with-32-characters', name = '17 Delete owned test book', method = 'DELETE', values = {} } = {}) {
  const settings = { baseUrl: origin, confirmTestDatabase: database, apiKey: key };
  const variables = new Map(Object.entries({ ...settings, ...values }));
  const locals = new Map();
  const assertions = [];
  let errorMessage = null;
  const pm = {
    environment: { get: () => { throw new Error('Environment access is forbidden'); } },
    globals: { get: () => { throw new Error('Global access is forbidden'); } },
    variables: { set: (k, value) => locals.set(k, value) },
    collectionVariables: {
      get: (k) => variables.get(k),
      set: (k, value) => variables.set(k, value),
      unset: (k) => variables.delete(k),
    },
    info: { requestName: name },
    request: { method },
    expect: (value) => ({ to: { eql: (expected) => expect(value).toEqual(expected) } }),
    test: (testName, assertion) => {
      try {
        assertion();
        assertions.push({ name: testName, passed: true });
      } catch (error) {
        assertions.push({ name: testName, passed: false, error });
      }
    },
    execution: {
      skipRequest: () => {
        throw new Error('Silent skipRequest must not be used');
      },
    },
  };
  try {
    vm.runInNewContext(guard, { pm });
  } catch (error) {
    errorMessage = error.message;
  }
  return { aborted: errorMessage !== null, errorMessage, variables, locals, assertions };
}

describe('Postman collection local safety contract', () => {
  test.each([
    ['remote origin', { origin: 'https://example.com' }],
    ['localhost lookalike', { origin: 'http://localhost.attacker.example' }],
    ['development database', { database: 'get_the_book' }],
    ['missing database declaration', { database: '' }],
    ['empty key', { key: '' }],
    ['short key', { key: 'short' }],
    ['base URL with API suffix', { origin: 'http://localhost:3000/api' }],
    ['origin with credentials', { origin: 'http://secret@127.0.0.1:3000' }],
  ])('throws clear error instead of silent skip for %s', (_label, options) => {
    const result = evaluateGuard({ ...options, values: { ownedBookId: 'B003' } });
    expect(result.aborted).toBe(true);
    expect(result.errorMessage).toContain('Variables');
    expect(result.assertions[0].passed).toBe(false);
  });

  test('does not delete a book that was not created by this run and surfaces clear error', () => {
    const result = evaluateGuard();
    expect(result.aborted).toBe(true);
    expect(result.errorMessage).toContain('04 Create book');
    expect(result.assertions.map((item) => item.passed)).toEqual([true, false]);
  });

  test('permits cleanup only after ownership has been established', () => {
    const result = evaluateGuard({ values: { ownedBookId: 'B003' } });
    expect(result.aborted).toBe(false);
    expect(result.assertions.every((item) => item.passed)).toBe(true);
  });

  test('allows direct send on 04 Create book so server errors appear in Response', () => {
    const result = evaluateGuard({ name: '04 Create book', method: 'POST' });
    expect(result.aborted).toBe(false);
    expect(result.assertions.every((item) => item.passed)).toBe(true);
  });

  test('a new full run clears stale ownership and cover URL', () => {
    const result = evaluateGuard({ name: '01 Health', method: 'GET', values: {
      ownedBookId: 'B003', safeToCreate: 'yes', coverUrl: '/uploads/covers/stale.png',
    } });
    expect(result.aborted).toBe(false);
    expect(Object.fromEntries(result.variables)).toEqual({
      baseUrl: 'http://127.0.0.1:3000',
      confirmTestDatabase: 'get_the_book_test',
      apiKey: 'local-test-only-key-with-32-characters',
      bookId: 'B003',
    });
  });

  test('exports empty collection configuration, no separate environment file, and no file paths', () => {
    expect(fs.existsSync(legacyEnvironmentPath)).toBe(false);
    expect(collection.variable.filter((entry) => ['baseUrl', 'apiKey', 'confirmTestDatabase'].includes(entry.key))
      .map((entry) => [entry.key, entry.value])).toEqual([
      ['baseUrl', ''], ['apiKey', ''], ['confirmTestDatabase', ''],
    ]);
    const uploads = collection.item.filter((item) => item.request.body?.mode === 'formdata');
    expect(uploads).toHaveLength(2);
    for (const item of uploads) {
      expect(item.request.body.formdata).toEqual([{ key: 'cover', type: 'file', src: '' }]);
      expect(item.request.header.map((header) => header.key)).not.toContain('Content-Type');
    }
  });

  test('no collection or item script reads or writes pm.environment, pm.globals, or skipRequest', () => {
    const allEvents = [
      ...(collection.event || []),
      ...collection.item.flatMap((item) => item.event || []),
    ];
    for (const event of allEvents) {
      const source = event.script.exec.join('\n');
      expect(source).not.toMatch(/pm\.(environment|globals)\b/);
      expect(source).not.toContain('skipRequest');
    }
  });

  test('pins request variables to collection values without consulting environment or globals', () => {
    const result = evaluateGuard({ values: {
      ownedBookId: 'B003', bookId: 'B003', coverUrl: '/uploads/covers/collection.png',
    } });
    expect(result.aborted).toBe(false);
    expect(Object.fromEntries(result.locals)).toEqual({
      baseUrl: 'http://127.0.0.1:3000', apiKey: 'local-test-only-key-with-32-characters',
      bookId: 'B003', coverUrl: '/uploads/covers/collection.png',
    });
  });

  test('all request assertion scripts compile and CRUD bodies are JSON', () => {
    expect(collection.item).toHaveLength(18);
    for (const item of collection.item) {
      const tests = item.event.filter((event) => event.listen === 'test');
      expect(tests).toHaveLength(1);
      expect(tests[0].script.exec.join('\n')).toContain('pm.test(');
      for (const event of item.event) {
        expect(() => new vm.Script(event.script.exec.join('\n'))).not.toThrow();
      }
      if (item.request.body?.mode === 'raw') {
        expect(() => JSON.parse(item.request.body.raw)).not.toThrow();
      }
    }
  });
});
