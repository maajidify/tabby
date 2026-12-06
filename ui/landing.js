async function loadDemo() {
  try {
    const response = await fetch('/api/demo-video', {signal: AbortSignal.timeout(5000)});
    if (!response.ok) return;
    const {videoId} = await response.json();
    if (typeof videoId !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) return;

    const player = document.createElement('iframe');
    player.src = 'https://www.youtube-nocookie.com/embed/' + videoId;
    player.title = 'Watch the Tabby demo';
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
