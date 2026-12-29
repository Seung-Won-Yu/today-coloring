// 브라우저용 스크립트를 가짜 window 위에서 그대로 실행한다. 설치할 것 없이 `node --test` 로 돈다.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');

export function loadScripts(files, globals = {}) {
  const context = vm.createContext({ console, atob, ...globals });
  context.window = context;
  // vm 안에서는 전역 이름을 찾는 값이 비싸다. 계산에 자주 쓰는 것을 렉시컬 이름으로 두면 열 배쯤 빨라진다.
  vm.runInContext(['Math', 'Float32Array', 'Float64Array', 'Int32Array', 'Uint8Array', 'Uint8ClampedArray'].map((name) => `const ${name} = globalThis.${name};`).join('\n'), context);
  files.forEach((file) => vm.runInContext(read(file), context, { filename: file }));
  return context;
}

// 용량 제한이 있는 localStorage
export function createStorage(initial = {}, limit = Infinity) {
  const map = new Map(Object.entries(initial));
  const size = () => [...map].reduce((sum, [key, value]) => sum + key.length + value.length, 0);
  return {
    get length() { return map.size; },
    key: (index) => [...map.keys()][index] ?? null,
    getItem: (key) => map.get(key) ?? null,
    setItem(key, value) {
      const previous = map.get(key);
      map.set(key, String(value));
      if (size() <= limit) return;
      if (previous === undefined) map.delete(key); else map.set(key, previous);
      throw new Error('QuotaExceededError');
    },
    removeItem: (key) => { map.delete(key); },
    json: (key) => JSON.parse(map.get(key) ?? 'null')
  };
}

// vm 안에서 만든 객체는 원형이 달라 deepStrictEqual 이 실패하므로 값만 떼어 비교한다.
export const plain = (value) => JSON.parse(JSON.stringify(value));

// 색칠 엔진을 이루는 파일들
export const ENGINE = ['texture', 'paint-page', 'materials', 'line-color', 'stroke', 'symmetry', 'ink', 'painterly', 'rub', 'paint'].map((name) => `js/utils/${name}.js`);
