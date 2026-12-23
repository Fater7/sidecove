import { createServer } from 'node:http';
import { launchBrowserWithExtension, openSidebar } from './helpers/extension-helper.js';

let browser, sidebar, server, base;
const list = '.space.active [data-tab-type="temporary"]';
const row = id => `${list} .tab[data-tab-id="${id}"]`;

beforeAll(async () => {
    server = createServer((req, res) => {
        res.setHeader('Content-Type', 'text/html');
        res.end(`<title>Duplicate test ${req.url}</title>`);
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
    const result = await launchBrowserWithExtension();
    browser = result.browser;
    sidebar = await openSidebar(browser, result.extensionId);
    await sidebar.setViewport({ width: 360, height: 760 });
    await sidebar.waitForSelector(list);
});

afterAll(async () => {
    await browser?.close();
    await new Promise(resolve => server?.close(resolve));
});

async function openTabs(...paths) {
    const ids = [];
    for (const path of paths) {
        const id = await sidebar.evaluate(
            async url => (await chrome.tabs.create({ url, active: false })).id,
            base + path
        );
        await sidebar.waitForSelector(row(id));
        await sidebar.waitForFunction(
            async id => (await chrome.tabs.get(id)).status === 'complete',
            { polling: 50 },
            id
        );
        ids.push(id);
    }
    return ids;
}

async function expectRows(expected) {
    await sidebar.waitForFunction(
        (selector, expected) => {
            const ids = new Set(expected.flat());
            const blocks = [...document.querySelector(selector).children].map(el =>
                el.matches('.duplicate-tab-group')
                    ? [...el.children].map(row => Number(row.dataset.tabId))
                    : Number(el.dataset.tabId)
            );
            return (
                JSON.stringify(blocks.filter(block => ids.has(Array.isArray(block) ? block[0] : block))) ===
                JSON.stringify(expected)
            );
        },
        { timeout: 5000, polling: 50 },
        list,
        expected
    );
}

test('opening, navigating and closing a single tab updates groups without an alarm', async () => {
    await sidebar.evaluate(() =>
        chrome.storage.sync.set({ mergeDuplicateTabsEnabled: true, mergeDuplicateTabsIdleMinutes: 1 })
    );
    const [first, other, last] = await openTabs('/one?version=4', '/other', '/one?version=8&file=a%2Fb');
    await expectRows([[last, first], other]);
    expect(await sidebar.evaluate(() => chrome.alarms.get('mergeDuplicateTabs'))).toBeUndefined();
    await sidebar.evaluate((id, url) => chrome.tabs.update(id, { url }), last, base + '/one?version=8&file=a%2Fb#part');
    await expectRows([last, other, first]);
    await sidebar.evaluate((id, url) => chrome.tabs.update(id, { url }), last, base + '/one');
    await expectRows([[last, first], other]);
    await sidebar.$eval(row(first), el => el.click());
    await sidebar.waitForFunction(async id => (await chrome.tabs.get(id)).active, { polling: 50 }, first);
    expect(await sidebar.evaluate(async id => (await chrome.tabs.get(id)).url, first)).toBe(base + '/one?version=4');
    await sidebar.evaluate(() => chrome.runtime.sendMessage({ command: 'stepTabInSpace', direction: 'prev' }));
    await sidebar.waitForFunction(async id => (await chrome.tabs.get(id)).active, { polling: 50, timeout: 5000 }, last);
    await sidebar.bringToFront();
    await sidebar.$eval(`${row(last)} .tab-close`, el => el.click());
    await sidebar.waitForSelector(row(last), { hidden: true });
    await expectRows([other, first]);
    expect(await sidebar.evaluate(async id => (await chrome.tabs.get(id)).id, first)).toBe(first);
    await sidebar.evaluate(ids => chrome.tabs.remove(ids), [first, other]);
});

async function drag(sourceId, targetId) {
    const [source, target] = await sidebar.evaluate(
        (...selectors) =>
            selectors.map(selector => {
                const rect = document.querySelector(selector).getBoundingClientRect();
                return { x: rect.left + 55, y: rect.top + rect.height / 2 };
            }),
        row(sourceId),
        row(targetId)
    );
    await sidebar.setDragInterception(true);
    await sidebar.mouse.dragAndDrop(source, target, { delay: 80 });
}

test('adjacent groups move intact and other tabs land outside the target group', async () => {
    const [a1, b1, single, a2, b2] = await openTabs('/a?v=1', '/b', '/single', '/a?v=2', '/b');
    await expectRows([[b2, b1], [a2, a1], single]);
    const frame = await sidebar.$eval(`${list} .duplicate-tab-group + .duplicate-tab-group`, group => ({
        gap: group.getBoundingClientRect().top - group.previousElementSibling.getBoundingClientRect().bottom,
        shadow: getComputedStyle(group).boxShadow
    }));
    expect(frame.gap).toBe(7);
    expect(frame.shadow).toContain('inset');
    await drag(a1, b2);
    await expectRows([[a2, a1], [b2, b1], single]);
    await drag(single, b2);
    await expectRows([[a2, a1], single, [b2, b1]]);
    await sidebar.waitForFunction(
        async expected => {
            const { spaces } = await chrome.runtime.sendMessage({ type: 'spaceStore', action: 'get' });
            const stored = spaces[0].temporaryTabs.filter(id => expected.includes(id));
            return JSON.stringify(stored) === JSON.stringify(expected);
        },
        { timeout: 5000, polling: 50 },
        [b1, b2, single, a1, a2]
    );
    await sidebar.reload();
    await sidebar.waitForSelector(list);
    await expectRows([[a2, a1], single, [b2, b1]]);
});
