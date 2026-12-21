import { groupDuplicateTabs } from '../../../shared/duplicate-tabs.js';

export function renderTemporaryRows(container, rows) {
    const groups = groupDuplicateTabs(rows, row =>
        row.classList.contains('favorite-fallback') ? null : row.dataset.url
    );
    const fragment = document.createDocumentFragment();
    for (const members of groups) {
        if (members.length === 1) {
            fragment.append(members[0]);
            continue;
        }
        const group = document.createElement('div');
        group.className = 'duplicate-tab-group';
        group.setAttribute('role', 'group');
        group.setAttribute('aria-label', 'Duplicate tabs');
        group.append(...members);
        fragment.append(group);
    }
    container.replaceChildren(fragment);
}

// Closing, pinning or moving one row via its menu leaves the other tab usable.
export function removeTabRow(row) {
    const group = row.closest('.duplicate-tab-group');
    row.remove();
    if (group?.childElementCount === 1) group.replaceWith(group.firstElementChild);
}

export function dragUnit(row) {
    return row.closest('.duplicate-tab-group') || row;
}

// Expand only drags, never clicks or context-menu actions. A multi-selection can
// contain more than one row of the same group.
export function expandDragItems(rows) {
    const units = new Set(rows.map(dragUnit));
    return [...units].flatMap(unit => (unit.classList.contains('duplicate-tab-group') ? [...unit.children] : [unit]));
}
