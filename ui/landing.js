const table = document.getElementById('receipt-table');
const toggle = document.getElementById('toggle-history');
const extraRows = table.querySelectorAll('tr[data-setup]');
const count = table.querySelectorAll('tbody tr').length;

function showHistory(expanded) {
  for (const row of extraRows) row.hidden = !expanded;
  toggle.setAttribute('aria-expanded', String(expanded));
  toggle.textContent = expanded ? 'Show purchase highlights' : 'Show all ' + count + ' transactions';
}

showHistory(false);
toggle.hidden = false;
toggle.addEventListener('click', () => showHistory(toggle.getAttribute('aria-expanded') !== 'true'));

async function loadDemo() {
  try {
    const response = await fetch('/api/demo-video', {signal: AbortSignal.timeout(5000)});
    if (!response.ok) return;
    const {videoId} = await response.json();
    if (typeof videoId !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) return;

    const player = document.createElement('iframe');
    player.src = 'https://www.youtube-nocookie.com/embed/' + videoId;
    player.title = 'Tabby demo walkthrough';
    player.loading = 'lazy';
    player.allow = 'encrypted-media; picture-in-picture; fullscreen';
    player.allowFullscreen = true;
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    const link = document.getElementById('watch-on-youtube');
    link.href = 'https://www.youtube.com/watch?v=' + videoId;
    link.hidden = false;
    document.getElementById('demo-frame').replaceChildren(player);
  } catch {
    // The static poster also works offline or before a video has been configured.
  }
}

loadDemo();
