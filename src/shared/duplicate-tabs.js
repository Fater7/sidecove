// Input is one window's temporary tabs in display order. The first occurrence
// anchors each group. Keep the full address, including the query and fragment.
export function groupDuplicateTabs(items, urlFor) {
    const groups = [];
    const byUrl = new Map();
    for (const item of items) {
        const url = urlFor(item);
        if (!url || !/^(https?:|file:)/i.test(url)) {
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
