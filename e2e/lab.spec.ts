import { readFile } from 'node:fs/promises';
import { expect, test as base, type Page } from '@playwright/test';
import { STUDENT_KEY, TEACHER_KEY } from './settings.ts';

const JOIN = '**/api/poc/join-token';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const status = (page: Page) => page.getByRole('status');
const failure = (page: Page) => page.getByRole('alert').filter({ hasText: '작업에 실패했습니다' });

// Every test starts on the page and fails on external requests or uncaught page errors.
const test = base.extend<{ sockets: string[] }>({
  sockets: [async ({ page }, use) => {
    const sockets: string[] = [];
    const external: string[] = [];
    const errors: string[] = [];
    page.on('websocket', socket => sockets.push(new URL(socket.url()).host));
    page.on('request', request => {
      const url = new URL(request.url());
      if (/^(https?|wss?):$/.test(url.protocol) && url.hostname !== '127.0.0.1') external.push(url.origin);
    });
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await use(sockets);
    expect(external).toEqual([]);
    expect(sockets.filter(host => !host.startsWith('127.0.0.1'))).toEqual([]);
    expect(errors).toEqual([]);
  }, { auto: true }],
});

async function exportReport(page: Page) {
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'JSON 내보내기').click()]);
  expect(download.suggestedFilename()).toMatch(/^lesora-(livekit|zoom)-\d+\.json$/);
  return readFile(await download.path(), 'utf8');
}

async function expectIdle(page: Page) {
  await expect(button(page, '수업 입장')).toBeEnabled();
  await expect(button(page, '나가기')).toBeDisabled();
  await expect(status(page)).toContainText('연결 안 됨 · 참가자 0명');
  await expect(page.getByLabel('참가자 미디어').locator('> *')).toHaveCount(0);
  await expect(page.getByLabel('화면공유', { exact: true }).locator('> *')).toHaveCount(0);
}

test('initial page allows only actions that make sense before joining', async ({ page }) => {
  await expect(status(page)).toContainText('입장 전 · 연결 안 됨 · 참가자 0명');
  await expect(button(page, '수업 입장')).toBeDisabled();
  for (const name of ['나가기', '오디오 재생 허용', '마이크 켜기', '카메라 켜기', '화면공유 시작', '음성 우선 모드']) {
    await expect(button(page, name)).toBeDisabled();
  }
  await page.getByLabel('테스터 접근키').fill(STUDENT_KEY);
  await expect(button(page, '수업 입장')).toBeEnabled();
  await page.getByLabel('표시 이름').fill('   ');
  await expect(button(page, '수업 입장')).toBeDisabled();
});

test('the selected provider and form values reach the API, and a wrong key is refused', async ({ page }) => {
  await page.getByLabel('RTC 공급자').selectOption('zoom');
  await page.getByLabel('표시 이름').fill('학생 A');
  await page.getByLabel('테스터 접근키').fill('wrong-key');
  const [response] = await Promise.all([page.waitForResponse(JOIN), button(page, '수업 입장').click()]);
  expect(response.request().postDataJSON()).toEqual({ provider: 'zoom', room: 'lesora-poc', name: '학생 A' });
  expect(response.status()).toBe(401);
  await expect(status(page)).toContainText('입장 거절 (401)');
  await expect(failure(page)).toBeVisible();
  await expectIdle(page);
});

test('a room outside the allowed one is refused and the user can correct it', async ({ page, sockets }) => {
  await page.getByLabel('테스터 접근키').fill(STUDENT_KEY);
  await page.getByLabel('수업방').fill('other-room');
  await button(page, '수업 입장').click();
  await expect(status(page)).toContainText('입장 거절 (403)');
  await expect(page.getByLabel('수업방')).toBeEnabled();
  await expectIdle(page);
  expect(sockets).toEqual([]);
});

test('an unconfigured provider is reported as refused', async ({ page }) => {
  await page.getByLabel('RTC 공급자').selectOption('zoom');
  await page.getByLabel('테스터 접근키').fill(TEACHER_KEY);
  await button(page, '수업 입장').click();
  await expect(status(page)).toContainText('입장 거절 (503)');
  await expectIdle(page);
});

test('a lost API connection ends in a failed state, not in "connecting"', async ({ page }) => {
  await page.route(JOIN, route => route.abort('connectionfailed'));
  await page.getByLabel('테스터 접근키').fill(STUDENT_KEY);
  await button(page, '수업 입장').click();
  await expect(status(page)).toContainText('입장 실패');
  await expect(failure(page)).toBeVisible();
  await expectIdle(page);
});

test('repeated clicks send one request and the form is locked meanwhile', async ({ page }) => {
  let requests = 0;
  let release = () => {};
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route(JOIN, async route => { requests++; await held; await route.continue(); });
  await page.getByLabel('테스터 접근키').fill('wrong-key');
  // Same task, before React can disable the button.
  await button(page, '수업 입장').evaluate((element: HTMLButtonElement) => { element.click(); element.click(); element.click(); });
  await expect(status(page)).toContainText('처리 중…');
  await expect(button(page, '수업 입장')).toBeDisabled();
  await expect(page.getByLabel('RTC 공급자')).toBeDisabled();
  release();
  await expect(status(page)).toContainText('입장 거절 (401)');
  expect(requests).toBe(1);
});

test('a failed LiveKit connection is cleaned up, can be retried and leaks no credential', async ({ page, sockets }) => {
  await page.getByLabel('테스터 접근키').fill(STUDENT_KEY);
  const tokens: string[] = [];
  for (let attempt = 1; attempt <= 2; attempt++) {
    const before = sockets.length;
    const [response] = await Promise.all([page.waitForResponse(JOIN), button(page, '수업 입장').click()]);
    expect(response.status()).toBe(200);
    tokens.push((await response.json()).token);
    await expect(status(page)).toContainText('입장 실패', { timeout: 20_000 });
    // The real SDK really tried to connect, so this is not just an API failure.
    expect(sockets.length).toBeGreaterThan(before);
    await expect(failure(page)).toBeVisible();
    await expectIdle(page);
  }
  const report = await exportReport(page);
  expect(JSON.parse(report).events.filter((event: { type: string }) => event.type === 'operation-failed')).toHaveLength(2);
  const visible = await page.locator('body').innerText();
  for (const secret of [STUDENT_KEY, ...tokens]) {
    expect(secret.length).toBeGreaterThan(20);
    expect(report).not.toContain(secret);
    expect(visible).not.toContain(secret);
  }
});

test('the exported report contains the recorded trial', async ({ page }) => {
  await page.getByLabel('시험 프로파일 / PC 메모').fill('E2E 프로파일');
  await button(page, '새 시험 기록').click();
  await button(page, '관찰 시점 표시').click();
  const report = JSON.parse(await exportReport(page));
  expect(report).toMatchObject({ schemaVersion: 1, provider: 'livekit', profile: 'E2E 프로파일' });
  expect(report.events.map((event: { type: string; detail: string }) => [event.type, event.detail]))
    .toEqual([['trial-start', 'E2E 프로파일'], ['manual-observation', 'E2E 프로파일']]);
});

// Observes the browser API only; the app code is unchanged.
type Observed = { tracks: MediaStreamTrack[]; errors: string[] };
async function observeDevices(page: Page, synthetic = false) {
  await page.evaluate(synthetic => {
    // Chromium's fake microphone hangs on some macOS hosts, so granted devices are tracks made in the page.
    const original = synthetic
      ? async () => new MediaStream([
        ...document.createElement('canvas').captureStream().getTracks(),
        ...new AudioContext().createMediaStreamDestination().stream.getTracks(),
      ])
      : navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    const observed: Observed = { tracks: [], errors: [] };
    Object.assign(window, { observed });
    navigator.mediaDevices.getUserMedia = async constraints => {
      try {
        const stream = await original(constraints);
        observed.tracks.push(...stream.getTracks());
        return stream;
      } catch (error) { observed.errors.push((error as Error).name); throw error; }
    };
  }, synthetic);
  return () => page.evaluate(() => {
    const { tracks, errors } = (window as unknown as { observed: Observed }).observed;
    return { tracks: tracks.map(track => track.readyState), errors };
  });
}

test('denied device permission shows an error and stays usable', async ({ page }) => {
  const observed = await observeDevices(page);
  await button(page, '장치 권한 점검').click();
  await expect(failure(page)).toBeVisible();
  await expect(button(page, '장치 권한 점검')).toBeEnabled();
  await expect(page.locator('pre')).toContainText('operation-failed');
  expect(await observed()).toEqual({ tracks: [], errors: ['NotAllowedError'] });
});

test('the device check releases the camera and microphone', async ({ page }) => {
  const observed = await observeDevices(page, true);
  await button(page, '장치 권한 점검').click();
  await expect(page.locator('pre')).toContainText('device-check audioTracks=1; videoTracks=1; secureContext=true');
  await expect(failure(page)).toHaveCount(0);
  expect(await observed()).toEqual({ tracks: ['ended', 'ended'], errors: [] });
});
