import { ubbToText } from '../lib/inbox-utils';
import './ubb-toolbar';

const TWEET_MAX_LENGTH = 280;
const SHARE_URL_WEIGHT = 23;
const SHORT_URL_LENGTH = 23;

function tweetWeightedLength(value: string) {
    const text = value.replace(/https?:\/\/[^\s)]+/gi, 'x'.repeat(SHORT_URL_LENGTH));
    let length = 0;
    for (const character of text) {
        const codePoint = character.codePointAt(0) ?? 0;
        const weightOne = codePoint <= 0x10ff
            || (codePoint >= 0x2000 && codePoint <= 0x200d)
            || (codePoint >= 0x2010 && codePoint <= 0x201f)
            || (codePoint >= 0x2032 && codePoint <= 0x2037);
        length += weightOne ? 1 : 2;
    }
    return length;
}

document.querySelector('#filter')?.addEventListener('change', (event) => {
    const filterSelect = event.currentTarget as HTMLSelectElement;
    filterSelect.closest('form')?.requestSubmit();
});

document.querySelectorAll<HTMLButtonElement>('[data-save-complete="true"]').forEach((button) => {
    window.setTimeout(() => {
        button.textContent = 'Save reply';
        button.removeAttribute('data-save-complete');
    }, 2_000);
});

const supportsFieldSizing = typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content');

document.querySelectorAll<HTMLElement>('[data-entry]').forEach((entry) => {
    const reply = entry.querySelector<HTMLTextAreaElement>('[data-entry-reply]');
    const tweetButton = entry.querySelector<HTMLButtonElement>('[data-tweet-reply]');
    const tweetStatus = entry.querySelector<HTMLElement>('[data-tweet-status]');
    if (!reply || !tweetButton) return;

    const autoResizeReply = () => {
        if (supportsFieldSizing) return;
        reply.style.height = 'auto';
        reply.style.height = `${reply.scrollHeight}px`;
    };

    const updateTweetButton = () => {
        autoResizeReply();
        const text = ubbToText(reply.value).trim();
        const tooLong = tweetWeightedLength(text) + SHARE_URL_WEIGHT > TWEET_MAX_LENGTH;
        tweetButton.disabled = entry.dataset.status !== 'published' || !text || tooLong;
        if (tweetStatus) {
            tweetStatus.hidden = !tooLong;
            if (tooLong) {
                tweetStatus.textContent = "The reply and its share link exceed X's 280-character limit. Shorten the reply to tweet it.";
            }
        }
    };

    reply.addEventListener('input', updateTweetButton);
    tweetButton.addEventListener('click', () => {
        const text = ubbToText(reply.value).trim();
        const id = tweetButton.dataset.entryId;
        if (
            !text ||
            !id ||
            tweetButton.disabled ||
            tweetWeightedLength(text) + SHARE_URL_WEIGHT > TWEET_MAX_LENGTH
        ) return;

        const publicUrl = new URL(`/ask/q/${id}`, window.location.origin);
        const intentUrl = new URL('https://twitter.com/intent/tweet');
        intentUrl.searchParams.set('text', text);
        intentUrl.searchParams.set('url', publicUrl.href);
        window.open(intentUrl.href, '_blank', 'noopener,noreferrer');
    });

    updateTweetButton();
});
