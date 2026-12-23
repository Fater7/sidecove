import test from 'node:test';
import assert from 'node:assert/strict';
import { groupDuplicateTabs } from '../../../src/shared/duplicate-tabs.js';

test('interleaved duplicate addresses form stable adjacent groups without changing stored order', () => {
    const urls = ['https://a.test/', 'file:///b', 'https://a.test/', 'http://c.test/', 'file:///b', 'https://a.test/'];
    const ids = [0, 1, 2, 3, 4, 5];
    assert.deepEqual(
        groupDuplicateTabs(ids, id => urls[id]),
        [[0, 2, 5], [1, 4], [3]]
    );
    assert.deepEqual(ids, [0, 1, 2, 3, 4, 5]);
});

test('queries are ignored, including when only some copies have one or a fragment contains a question mark', () => {
    const urls = [
        'https://a.test/review/1?version=8&file=a%2Fb',
        'https://a.test/review/1?version=4#comment',
        'https://a.test/review/1',
        'https://a.test/review/1?version=5',
        'https://a.test/review/1#comment',
        'https://a.test/review/1#comment?section=2',
        'file:///b?page=2',
        'file:///b'
    ];
    assert.deepEqual(
        groupDuplicateTabs(urls.keys(), id => urls[id]),
        [[0, 2, 3], [1, 4], [5], [6, 7]]
    );
});

test('code.byted.org groups merge request views by repository and number', () => {
    const repo = 'https://code.byted.org/team/project';
    const mr = `${repo}/merge_requests/42`;
    const urls = [
        `${mr}/changes?to_version=3&ck_commit_sha=abc`,
        `${repo}/merge_requests/420`,
        mr,
        'https://code.byted.org/team/other/merge_requests/42',
        `${mr}/commits/abc#file`,
        'https://code.byted.org/other/project/merge_requests/42/changes',
        `${mr}/`
    ];
    assert.deepEqual(
        groupDuplicateTabs(urls.keys(), id => urls[id]),
        [[0, 2, 4, 6], [1], [3], [5]]
    );
});

test('the merge request rule leaves other hosts and non-MR paths alone', () => {
    for (const base of [
        'https://code.byted.org.example.com/team/project/merge_requests/42',
        'https://code.byted.org/team/project/merge_requests/42draft',
        'https://code.byted.org/team/project/issues/42',
        'https://code.byted.org/team/project/blob/main/merge_requests/42',
        'file://code.byted.org/team/project/merge_requests/42'
    ]) {
        const urls = [base, `${base}/changes`, `${base}#section`];
        assert.deepEqual(
            groupDuplicateTabs(urls, url => url),
            urls.map(url => [url])
        );
    }
});

test('paths, fragments and schemes matter, and internal or unknown URLs never group', () => {
    const urls = [
        'https://a.test/',
        'https://a.test/other?q=1',
        'https://a.test/#s',
        'http://a.test/',
        'chrome://newtab/',
        'chrome://newtab/',
        'about:blank',
        'about:blank',
        '',
        '',
        undefined,
        undefined
    ];
    assert.deepEqual(
        groupDuplicateTabs(urls, url => url),
        urls.map(url => [url])
    );
});
