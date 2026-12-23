// Only the grouping key changes. Each tab keeps its original URL.
function duplicateKey(address) {
    if (!address || !/^(https?:|file:)/i.test(address)) return null;
    try {
        const url = new URL(address);
        if (url.hostname === 'code.byted.org' && url.protocol !== 'file:') {
            // Subpages and anchors belong to the same merge request.
            const mr = url.pathname.match(/^\/[^/]+\/[^/]+\/merge_requests\/\d+(?=\/|$)/);
            if (mr) return url.origin + mr[0];
        }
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
