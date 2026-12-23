// Ignore the query only for grouping. Keep the fragment and the tab's original URL.
function duplicateKey(address) {
    if (!address || !/^(https?:|file:)/i.test(address)) return null;
    try {
        const url = new URL(address);
        url.search = '';
        return url.href;
    } catch {
        return null;
    }
}

// Input is one window's temporary tabs in display order. The first occurrence
// anchors each group.
export function groupDuplicateTabs(items, urlFor) {
    const groups = [];
    const byUrl = new Map();
    for (const item of items) {
        const url = duplicateKey(urlFor(item));
        if (!url) {
            groups.push([item]);
            continue;
        }
        if (!byUrl.has(url)) {
            const group = [];
            byUrl.set(url, group);
            groups.push(group);
        }
        byUrl.get(url).push(item);
    }
    return groups;
}
