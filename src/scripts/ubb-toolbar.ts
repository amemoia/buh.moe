document.querySelectorAll<HTMLElement>('[data-formatting-toolbar]').forEach((toolbar) => {
    const form = toolbar.closest('form');
    const field = form?.querySelector<HTMLTextAreaElement>('[data-formatting-field]');
    const status = form?.querySelector<HTMLElement>('[data-formatting-status]');
    if (!field || !status) return;

    toolbar.addEventListener('click', (event) => {
        if (!(event.target instanceof Element)) return;
        const button = event.target.closest<HTMLButtonElement>('[data-ubb], [data-smiley]');
        if (!button || !toolbar.contains(button)) return;

        const start = field.selectionStart;
        const end = field.selectionEnd;
        const selected = field.value.slice(start, end);
        let replacement: string;
        let selectionStart: number;
        let selectionEnd: number;

        if (button.dataset.smiley) {
            replacement = `:${button.dataset.smiley}:`;
            selectionStart = replacement.length;
            selectionEnd = replacement.length;
        } else {
            const tag = button.dataset.ubb;
            if (!tag) return;
            const inner = tag === 'url' && !selected ? 'link text' : selected;
            const opening = tag === 'url' ? '[url=https://example.com]' : `[${tag}]`;
            const closing = `[/${tag}]`;
            replacement = `${opening}${inner}${closing}`;
            if (tag === 'url') {
                selectionStart = '[url='.length;
                selectionEnd = selectionStart + 'https://example.com'.length;
            } else {
                selectionStart = opening.length;
                selectionEnd = selectionStart + inner.length;
            }
        }

        const updated = `${field.value.slice(0, start)}${replacement}${field.value.slice(end)}`;
        if (updated.length > field.maxLength) {
            status.textContent = `The formatting tags would exceed the ${field.maxLength}-character limit.`;
            status.hidden = false;
            return;
        }

        field.value = updated;
        field.focus();
        field.setSelectionRange(start + selectionStart, start + selectionEnd);
        field.dispatchEvent(new Event('input', { bubbles: true }));
        status.hidden = true;
        const smileyMenu = button.closest('details');
        if (smileyMenu) smileyMenu.open = false;
    });
});
