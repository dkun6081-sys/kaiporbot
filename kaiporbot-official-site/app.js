(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealItems = [...document.querySelectorAll('.reveal')];
  if ('IntersectionObserver' in window && !reducedMotion) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -36px 0px' });
    revealItems.forEach((item, index) => {
      item.style.setProperty('--reveal-index', index % 5);
      observer.observe(item);
    });
  } else {
    revealItems.forEach((item) => item.classList.add('is-visible'));
  }


  const desktopPreviews = [...document.querySelectorAll('[data-desktop-preview]')];
  const canTilt = !reducedMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (canTilt) {
    desktopPreviews.forEach((preview) => {
      preview.addEventListener('pointermove', (event) => {
        const rect = preview.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        preview.style.setProperty('--tilt-x', `${(x * 3.2).toFixed(2)}deg`);
        preview.style.setProperty('--tilt-y', `${(-y * 2.4).toFixed(2)}deg`);
      });
      preview.addEventListener('pointerleave', () => {
        preview.style.setProperty('--tilt-x', '0deg');
        preview.style.setProperty('--tilt-y', '0deg');
      });
    });
  }

  const isEnglish = document.documentElement.lang === 'en';
  const copyText = isEnglish ? { copy: 'Copy checksum', copied: 'Copied', failed: 'Select and copy' } : { copy: '复制校验值', copied: '已复制', failed: '请手动复制' };
  const promptInput = document.querySelector('#demo-prompt');
  const demoOutput = document.querySelector('#demo-output');
  const demoForm = document.querySelector('#demo-form');
  const exampleButtons = [...document.querySelectorAll('[data-example]')];

  const runDemo = (prompt) => {
    if (!demoOutput) return;
    const task = prompt || (isEnglish
      ? 'Organize this week’s project progress and list follow-ups'
      : '整理本周项目进度，并列出需要跟进的事项');
    if (promptInput && !promptInput.value.trim()) promptInput.value = task;
    const output = isEnglish
      ? ['Here’s a simple plan:', '01  Gather the key notes and decisions', '02  Group open questions by owner', '03  Share a concise status update']
      : ['我先把任务整理成一个清晰的计划：', '01  收集关键进展与已做决定', '02  按负责人归纳待解决问题', '03  输出简短、可转发的状态更新'];
    demoOutput.replaceChildren();
    output.forEach((line, index) => {
      const row = document.createElement('p');
      row.className = index === 0 ? 'demo-answer-intro' : 'demo-answer-step';
      row.textContent = line;
      demoOutput.append(row);
    });
    demoOutput.classList.add('has-answer');
    demoOutput.closest('.hero-demo')?.classList.add('has-answer');
  };

  demoForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    runDemo(promptInput?.value.trim());
  });
  exampleButtons.forEach((button) => button.addEventListener('click', () => {
    if (!promptInput) return;
    promptInput.value = button.dataset.example || '';
    promptInput.focus();
    runDemo(promptInput.value);
  }));

  const manifestUrl = new URL('RELEASE-MANIFEST.json?v=20261229-v0.1.223g', document.currentScript?.src || window.location.href);
  fetch(manifestUrl, { cache: 'no-store' })
    .then((response) => {
      if (!response.ok) throw new Error('release manifest unavailable');
      return response.json();
    })
    .then((manifest) => {
      document.documentElement.dataset.release = manifest.version || '';
      document.querySelectorAll('[data-release-version]').forEach((node) => {
        node.textContent = manifest.version || '';
      });
      document.querySelectorAll('[data-platform]').forEach((card) => {
        const id = card.dataset.platform;
        const platform = id.startsWith('macos') ? 'macOS' : id === 'windows-x64' ? 'Windows' : id === 'android' ? 'Android' : 'iOS';
        const architecture = id === 'macos-arm64' ? 'Apple silicon' : id === 'macos-x64' ? 'Intel' : id === 'windows-x64' ? 'x64' : id === 'android' ? 'Android 手机' : 'iPhone';
        const release = manifest.platforms?.find((item) => item.platform === platform && item.architecture === architecture);
        const status = card.querySelector('.availability');
        const action = card.querySelector('.platform-download');
        const checksum = card.querySelector('.checksum-details code');
        const copy = card.querySelector('.copy-checksum');
        if (!release) return;
        const available = release.status === 'available' && Boolean(release.download);
        if (status) {
          status.classList.toggle('ready', available);
          status.classList.toggle('soon', !available);
          status.replaceChildren(document.createTextNode(available ? (isEnglish ? 'Available' : '可下载') : (isEnglish ? 'Coming soon' : '准备中')));
        }
        if (action && available) {
          action.href = release.download;
          action.setAttribute('download', release.artifact || '');
        }
        if (!available && action) {
          action.removeAttribute('href');
          action.setAttribute('aria-disabled', 'true');
        }
        card.querySelectorAll('.platform-meta[data-release-meta]').forEach((node) => {
          node.textContent = `${isEnglish ? 'Version' : '版本'} ${manifest.version || ''} · ${isEnglish ? 'Developer ID signed and notarized' : '已签名并公证'}`;
        });
        if (checksum && release.sha256) checksum.textContent = release.sha256;
        if (copy && release.sha256) copy.dataset.checksum = release.sha256;
      });
    })
    .catch(() => {
      document.documentElement.dataset.manifestStatus = 'unavailable';
    });

  document.addEventListener('click', async (event) => {
    const button = event.target.closest('.copy-checksum');
    if (!button) return;
    const previous = button.textContent;
    const value = button.dataset.checksum;
    try {
      await navigator.clipboard.writeText(value);
      button.textContent = copyText.copied;
    } catch {
      const code = button.closest('.checksum-details')?.querySelector('code');
      if (code && window.getSelection) {
        const range = document.createRange();
        range.selectNodeContents(code);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
      }
      button.textContent = copyText.failed;
    }
    window.setTimeout(() => { button.textContent = previous || copyText.copy; }, 1600);
  });
})();
