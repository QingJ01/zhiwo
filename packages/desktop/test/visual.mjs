import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { _electron, chromium } from 'playwright';

const desktop = fileURLToPath(new URL('..', import.meta.url));
const output = resolve(process.argv[2] || 'artifacts/desktop-v4');
const reference = process.argv[3];
const temp = await mkdtemp(join(tmpdir(), 'zhiwo-ui-v4-'));
const profile = join(temp, 'profile');
const vault = join(temp, 'vault');
await mkdir(profile);
await mkdir(output, { recursive: true });
await writeFile(join(profile, 'zhiwo-desktop.json'), JSON.stringify({ vaultRoot: vault, closeToTray: false }));
const clean = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
  !/^(?:ZHIWO_|ANTHROPIC_API_KEY$|OPENAI_API_KEY$|GEMINI_API_KEY$|ELECTRON_RUN_AS_NODE$)/i.test(name)));
let app, model;
try {
app = await _electron.launch({
  executablePath: process.env.ZHIWO_ELECTRON_EXE || undefined,
  cwd: desktop,
  args: [...(process.argv[4] === 'packaged' ? [] : ['.']), '--user-data-dir=' + profile],
  env: { ...clean, ZHIWO_DESKTOP_HEADLESS: '1', ZHIWO_HOME: vault, HOME: temp, USERPROFILE: temp },
});
  const page = await app.firstWindow();
  const win = await app.browserWindow(page);
  await win.evaluate((window) => window.showInactive());
  await page.keyboard.press("Escape");
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const heading = (name) => page.getByRole('heading', { name, exact: true }).first();
  const button = (name) => page.getByRole('button', { name, exact: true }).first();
  await button('创建并启用资料库').waitFor();
  await page.screenshot({ scale: "css", path: join(output, '00-onboarding.png') });
  await button('创建并启用资料库').click();
  await page.getByRole('textbox', { name: '你是谁' }).fill('合成测试用户');
  await button('保存并继续').click();
  await heading('今天，想聊点什么？').waitFor();
  await page.evaluate(async () => { await document.fonts.ready; });
  await page.screenshot({ scale: "css", path: join(output, '01-chat-light.png') });
  const message = page.getByRole('textbox', { name: '消息' });
  await message.fill('合成测试知识：木棉计划的评审在周五');
  await message.dispatchEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true });
  assert.notEqual(await message.inputValue(), '');
  await message.press('Enter');
  await page.getByText(/已直接记为你的笔记/).waitFor();
  await button('修改').click();
  await page.getByRole('textbox', { name: '记忆正文' }).fill('合成测试知识：木棉计划改为周六评审');
  await button('保存修改').click();
  await page.getByText('合成测试知识：木棉计划改为周六评审', { exact: true }).first().waitFor();
  await page.keyboard.press('Control+k');
  const search = page.getByRole('textbox', { name: '搜索关键词' });
  await search.fill('木棉计划');
  await page.getByRole('dialog').getByRole('button', { name: /木棉计划/ }).first().waitFor();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+n');
  await heading('今天，想聊点什么？').waitFor();
  await button('无痕').click();
  await message.fill('合成测试：无痕内容不会写入');
  await message.press('Enter');
  await page.getByText(/未回答也未写入资料库/).waitFor();
  for (const [i, name] of [[2, '治理与观测'], [3, '记忆'], [4, '连接'], [5, '设置']]) {
    await button(name).click();
    await heading(name).waitFor();
    await page.screenshot({ scale: "css", path: join(output, '0' + i + '-page.png'), animations: 'disabled' });
  }
  await button('记忆').click();
  await button('个人手稿').first().click();
  assert.equal(await page.getByRole('textbox').count(), 1);
  await page.getByRole('button', { name: /^me\.md/ }).click();
  await page.getByRole('dialog', { name: 'me.md' }).waitFor();
  await page.screenshot({ scale: 'css', path: join(output, '09-personal-doc.png'), animations: 'disabled' });
  await page.keyboard.press('Escape');
  await button('设置').click();
  await page.getByRole('button', { name: /^对话与记忆提炼/ }).click();
  await page.getByRole('dialog', { name: '语言模型' }).waitFor();
  await page.screenshot({ scale: 'css', path: join(output, '10-model-drawer.png'), animations: 'disabled' });
  await page.keyboard.press('Escape');
  await button('连接').click();
  await button('数据来源').click();
  const archive = join(temp, 'synthetic-chat.md');
  await writeFile(archive, '---\ntitle: Test archive\n---\n## User\nSynthetic import question\n\n## ChatGPT\nSynthetic import answer\n');
  await page.getByLabel('选择导出包').setInputFiles(archive);
  assert.equal(await button('开始导入').isDisabled(), true);
  await button('预览导出').click();
  await page.getByText(/1 段对话/).first().waitFor();
  assert.equal(await button('开始导入').isEnabled(), true);
  await page.screenshot({ scale: 'css', path: join(output, '08-import-preview.png'), animations: 'disabled' });
  await page.getByRole('dialog', { name: '导入历史对话' }).getByRole('button', { name: '关闭', exact: true }).click();
  await button('设置').click();
  await button('外观').click();
  await page.getByRole('combobox', { name: /^主题/ }).selectOption('dark');
  await page.keyboard.press('Control+n');
  await heading('今天，想聊点什么？').waitFor();
  await page.screenshot({ scale: "css", path: join(output, '06-chat-dark.png'), animations: 'disabled' });
  await win.evaluate((window) => window.setSize(780, 600));
  await page.waitForFunction(() => innerWidth <= 800);
  await button('设置').click();
  await page.getByRole('navigation', { name: '页面分类' }).waitFor();
  assert.equal(await page.locator('.subnav').evaluate((nav) => getComputedStyle(nav).flexDirection), 'row');
  await page.screenshot({ scale: 'css', path: join(output, '11-settings-narrow.png'), animations: 'disabled' });
  await page.keyboard.press('Control+n');
  await heading('今天，想聊点什么？').waitFor();
  const overlap = await page.evaluate(() => {
    const title = document.querySelector('.welcome').getBoundingClientRect();
    const composer = document.querySelector('.composer-surface').getBoundingClientRect();
    return title.bottom > composer.top || document.documentElement.scrollWidth > innerWidth;
  });
  assert.equal(overlap, false);
  await page.screenshot({ scale: "css", path: join(output, '07-chat-narrow.png'), animations: 'disabled' });
  assert.equal(await page.evaluate(() => window.zhiwo.invoke('getSettings').then((s) => 'syncToken' in s.prefs || 'cloudflareToken' in s.prefs)), false);
  const font = await page.evaluate(async () => { await document.fonts.load('400 15px "Noto Sans SC Variable"', '知我'); return document.fonts.check('400 15px "Noto Sans SC Variable"', '知我'); });
  assert.equal(font, true);
  model = createServer((request, response) => {
    request.resume();
    request.once('end', () => {
      response.writeHead(200, { 'content-type': 'text/event-stream' });
      response.write('data: ' + JSON.stringify({ choices: [{ delta: { content: '合成流式片段' } }] }) + '\n\n');
      const timer = setInterval(() => response.write(': keepalive\n\n'), 250);
      response.once('close', () => clearInterval(timer));
    });
  });
  await new Promise((done) => model.listen(0, '127.0.0.1', done));
  await page.evaluate((port) => window.zhiwo.invoke('saveModelSettings', {
    llm: { provider: 'openai', model: 'synthetic-stream', baseUrl: 'http://127.0.0.1:' + port, apiKey: 'synthetic-test-key' },
  }), model.address().port);
  await page.keyboard.press('Control+n');
  await message.fill('测试停止合成流式输出');
  await message.press('Enter');
  await page.getByText('合成流式片段', { exact: true }).waitFor();
  await button('停止生成').click();
  await page.getByText(/已停止生成/).waitFor();
  assert.deepEqual(await page.evaluate(() => window.zhiwo.invoke('listAppChats')), []);
  const timing = await page.evaluate(() => new Promise((resolve) => {
    const intervals = [];
    let first, last;
    const frame = (now) => {
      first ??= now;
      if (last !== undefined) intervals.push(now - last);
      last = now;
      if (now - first < 1000) requestAnimationFrame(frame);
      else {
        intervals.sort((a, b) => a - b);
        resolve({ viewport: innerWidth, scale: devicePixelRatio, medianFrameMs: intervals[Math.floor(intervals.length / 2)], p95FrameMs: intervals[Math.floor(intervals.length * 0.95)] });
      }
    };
    requestAnimationFrame(frame);
  }));
  await writeFile(join(output, 'frame-timing.json'), JSON.stringify(timing, null, 2));
  console.log('Frame timing (idle sample): ' + JSON.stringify(timing));
  assert.deepEqual(errors, []);
  console.log('PASS Electron onboarding, persistence, IME, keyboard search, incognito, five pages, local fonts, stopped stream, preferences redaction, light/dark and 780 px layout');
} finally {
  await app?.close();
  model?.closeAllConnections();
  if (model) await new Promise((done) => model.close(done));
  await rm(temp, { recursive: true, force: true });
}
if (reference) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1120, height: 720 }, colorScheme: 'light' });
    await page.route(/^https?:/, (route) => route.abort());
    await page.goto(pathToFileURL(resolve(reference)).href);
    for (const [i, name] of [[1, '对话'], [2, '治理与观测'], [3, '记忆'], [4, '连接'], [5, '设置']]) {
      const nav = page.locator('aside button').filter({ hasText: name }).first();
      if (await nav.count()) await nav.click();
      await page.screenshot({ scale: "css", path: join(output, 'reference-0' + i + '.png'), animations: 'disabled' });
    }
    await page.locator('aside button').filter({ hasText: '记忆' }).first().click();
    await page.getByRole('navigation', { name: '页面分类' }).getByRole('button', { name: '个人手稿' }).click();
    await page.getByRole('button', { name: /^me\.md/ }).first().click();
    await page.screenshot({ path: join(output, 'reference-09.png'), animations: 'disabled' });
    await page.keyboard.press('Escape');
    await page.locator('aside button').filter({ hasText: '设置' }).first().click();
    await page.getByRole('button', { name: /^对话与记忆提炼/ }).click();
    await page.screenshot({ path: join(output, 'reference-10.png'), animations: 'disabled' });
  } finally { await browser.close(); }
}
