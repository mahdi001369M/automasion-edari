// استاندارد آموزش: هیچ صفحه‌ای بدون آموزش کامل منتشر نمی‌شود
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';

async function loadTrainingModule() {
  const result = await build({
    entryPoints: ['src/lib/training.ts'],
    bundle: true,
    format: 'esm',
    write: false,
    platform: 'node',
    logLevel: 'silent',
  });
  const code = result.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

const training = await loadTrainingModule();
const registry = training.trainingRegistry;

const appSource = await readFile('src/App.tsx', 'utf8');
const staticRoutes = [...appSource.matchAll(/<Route\s+path="([^"]+)"/g)]
  .map((match) => match[1])
  .filter((path) => path.startsWith('/') && !path.includes(':') && path !== '*')
  // صفحه‌های عمومی (ورود و استعلام امضا) آموزش داخلی ندارند
  .filter((path) => path !== '/login' && path !== '/verify');

test('هر مسیر ثابت اپلیکیشن، آموزش اختصاصی دارد', () => {
  const missing = staticRoutes.filter((path) => !registry[path]);
  assert.deepEqual(missing, [], `این مسیرها آموزش ندارند: ${missing.join(', ')}`);
});

test('هر آموزش همهٔ بخش‌های لازم برای مبتدی را دارد', () => {
  for (const [key, content] of Object.entries(registry)) {
    assert.ok(content.title?.trim(), `${key}: عنوان خالی است`);
    assert.ok(content.purpose?.trim(), `${key}: هدف صفحه نوشته نشده`);
    assert.ok(content.audience?.trim(), `${key}: مخاطب مشخص نیست`);
    assert.ok(content.whenToUse?.trim(), `${key}: زمان استفاده مشخص نیست`);
    assert.ok(content.example?.trim(), `${key}: مثال واقعی ندارد`);
    assert.ok(content.steps.length > 0, `${key}: مرحلهٔ شروع کار ندارد`);
    assert.ok(content.commonErrors.length > 0, `${key}: اشتباهات محتمل ندارد`);
    assert.ok(content.troubleshooting.length > 0, `${key}: راه‌حل خطا ندارد`);
    assert.ok(content.tour.length > 0, `${key}: تور مرحله‌به‌مرحله ندارد`);
    assert.ok(content.image?.startsWith('/training/'), `${key}: تصویر صفحه تعیین نشده`);
    for (const step of content.tour) {
      assert.ok(step.title?.trim() && step.text?.trim(), `${key}: مرحلهٔ تور ناقص است`);
      assert.ok(step.selector?.trim(), `${key}: مرحلهٔ تور بدون selector است`);
    }
  }
});

test('ماژول‌های سازمانی هم آموزش پیش‌فرض کامل می‌گیرند', async () => {
  const modulesSource = await readFile('src/data/enterpriseModules.ts', 'utf8');
  const paths = [...modulesSource.matchAll(/path:\s*'([^']+)'/g)].map((match) => match[1]);
  assert.ok(paths.length > 0, 'هیچ ماژول سازمانی یافت نشد');
  for (const path of paths) {
    const content = training.trainingFor(path);
    assert.ok(content.purpose?.trim(), `${path}: هدف ندارد`);
    assert.ok(content.steps.length > 0, `${path}: مرحله ندارد`);
    assert.ok(content.tour.length > 0, `${path}: تور ندارد`);
  }
});

test('نامک تصویر و ادغام بازنویسی مدیر درست کار می‌کند', () => {
  assert.equal(training.trainingImagePath('/'), '/training/dashboard.png');
  assert.equal(training.trainingImagePath('/ai/hub'), '/training/ai-hub.png');
  assert.equal(training.trainingSlug('/dashboard/sector/:sector'), 'dashboard-sector-sector');
  const base = training.trainingFor('/letters');
  const merged = training.mergeTraining(base, { purpose: 'متن مدیر', steps: ['فقط یک مرحله'] });
  assert.equal(merged.purpose, 'متن مدیر');
  assert.deepEqual(merged.steps, ['فقط یک مرحله']);
  assert.equal(merged.key, '/letters');
});
