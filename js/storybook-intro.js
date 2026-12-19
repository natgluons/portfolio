(function () {
    const SEEN_KEY = 'nat-storybook-seen';
    const SVG_BASE = 'assets/icons/';
    const PNG_BASE = 'assets/images/intro/';
    const MASCOT_DEFAULT_SRC = 'assets/icons/shared/mascot_nobg.png';
    const MASCOT_VARIATION_SRC = 'assets/icons/shared/mascot_nobg_variation.png';

    function storageGet(key) {
        try {
            return window.localStorage.getItem(key);
        } catch (error) {
            return null;
        }
    }

    function storageSet(key, value) {
        try {
            window.localStorage.setItem(key, value);
        } catch (error) {
        }
    }

    function storageRemove(key) {
        try {
            window.localStorage.removeItem(key);
        } catch (error) {
        }
    }

    function mount(options) {
        const config = options || {};
        const root = config.root || document.getElementById('nat-storybook-intro');
        if (!root) {
            return null;
        }

        const skipRequested = document.documentElement.classList.contains('nat-intro-seen');
        if (!config.showEveryVisit && (skipRequested || storageGet(SEEN_KEY) === 'yes')) {
            // Remember skips too, so the intro stays gone on later visits.
            storageSet(SEEN_KEY, 'yes');
            root.remove();
            return null;
        }

        // The intro is about to be shown. Mark it immediately (not only after
        // clicking the book) so refreshing mid-intro does not replay it.
        // The ?intro replay link clears this key before the page loads.
        if (!config.showEveryVisit) {
            storageSet(SEEN_KEY, 'yes');
        }

        // Reveal each intro image only once it has loaded, so the fast loader
        // hand-off never exposes broken-image placeholders.
        root.addEventListener('load', function (event) {
            const image = event.target;
            if (image && image.tagName === 'IMG') {
                image.classList.add('is-ready');
            }
        }, true);

        const header = document.querySelector('.main-header');
        const artButton = root.querySelector('.nat-intro__art') || root.querySelector('.nat-intro__start');
        const preludeLines = Array.from(root.querySelectorAll('.nat-intro__prelude-line'));
        const preludeTexts = Array.from(root.querySelectorAll('.nat-intro__prelude-text'));
        const introMascots = Array.from(root.querySelectorAll('.nat-intro__mascot, .nat-intro__prelude-mascot'));
        const preludeMascot = root.querySelector('.nat-intro__prelude-mascot');
        const bookMascot = root.querySelector('.nat-intro__mascot');
        const introCenter = root.querySelector('.nat-intro__center');
        const footer = root.querySelector('.nat-intro__footer');
        const explicitTheme = config.theme === 'light' || config.theme === 'dark' ? config.theme : null;
        const onEnter = typeof config.onEnter === 'function' ? config.onEnter : null;
        const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
        const timers = new Set();
        let themeObserver = null;
        let headerObserver = null;
        let locked = false;
        let closed = false;
        let opening = false;
        let previousOverflow = '';
        let previousFocus = document.activeElement;
        let loadHandler = null;
        let mascotVariationTimer = null;
        let mascotResetTimer = null;
        let booted = false;
        // Brief splash so the loader is visibly the default hand-off, without
        // making anyone wait for page or artwork downloads.
        const MIN_LOADING_MS = 300;

        function prefersReducedMotion() {
            return Boolean(motionQuery && motionQuery.matches);
        }

        function later(callback, delay) {
            const timer = window.setTimeout(function () {
                timers.delete(timer);
                callback();
            }, delay);
            timers.add(timer);
            return timer;
        }

        function clearTimers() {
            timers.forEach(function (timer) {
                window.clearTimeout(timer);
            });
            timers.clear();
            mascotVariationTimer = null;
            mascotResetTimer = null;
        }

        function bootIntro() {
            if (booted || closed) {
                return;
            }
            booted = true;
            // Start the intro immediately underneath the loader, then fade the
            // loader after a short beat. No asset or window-load waiting.
            startPrelude();
            later(function () {
                if (!closed) {
                    root.classList.remove('is-booting');
                }
            }, MIN_LOADING_MS);
        }

        function setIntroMascotSource(source) {
            introMascots.forEach(function (mascot) {
                mascot.src = source;
            });
        }

        function scheduleMascotVariation() {
            mascotVariationTimer = later(function () {
                mascotVariationTimer = null;
                if (closed) {
                    return;
                }
                setIntroMascotSource(MASCOT_VARIATION_SRC);
                mascotResetTimer = later(function () {
                    mascotResetTimer = null;
                    setIntroMascotSource(MASCOT_DEFAULT_SRC);
                    if (!closed) {
                        scheduleMascotVariation();
                    }
                }, 1000);
            }, 5000 + Math.random() * 5000);
        }

        function stopMascotVariation() {
            [mascotVariationTimer, mascotResetTimer].forEach(function (timer) {
                if (timer !== null) {
                    window.clearTimeout(timer);
                    timers.delete(timer);
                }
            });
            mascotVariationTimer = null;
            mascotResetTimer = null;
        }

        function currentTheme() {
            if (explicitTheme) {
                return explicitTheme;
            }
            return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        }

        function applyTheme(theme) {
            const nextTheme = theme === 'dark' || theme === 'light' ? theme : currentTheme();
            root.setAttribute('data-theme', nextTheme);

            root.querySelectorAll('[data-intro-img]').forEach(function (image) {
                const name = image.getAttribute('data-intro-img');
                if (name) {
                    image.src = SVG_BASE + nextTheme + '/intro-' + name + '.svg';
                }
            });

            root.querySelectorAll('[data-intro-cover]').forEach(function (image) {
                const name = image.getAttribute('data-intro-cover');
                if (name) {
                    image.src = name === 'storybook-open'
                        ? SVG_BASE + nextTheme + '/intro-' + name + '.svg'
                        : PNG_BASE + nextTheme + '-' + name + '.png?v=nath-fancy-20261220';
                }
            });

            if (footer) {
                footer.style.backgroundImage = 'url("' + SVG_BASE + nextTheme + '/intro-pixel-grass-footer.svg")';
            }

            root.querySelectorAll('img').forEach(function (image) {
                if (image.complete && image.naturalWidth > 0) {
                    image.classList.add('is-ready');
                }
            });
        }

        function syncHeaderOffset() {
            const height = header ? Math.ceil(header.getBoundingClientRect().height) : 0;
            root.style.setProperty('--ni-top', (height > 0 ? height : 64) + 'px');
        }

        function lockScroll() {
            if (locked) {
                return;
            }
            previousOverflow = document.body.style.overflow;
            document.body.style.overflow = 'hidden';
            document.documentElement.classList.add('nat-intro-active');
            locked = true;
        }

        function unlockScroll() {
            if (!locked) {
                return;
            }
            document.body.style.overflow = previousOverflow;
            document.documentElement.classList.remove('nat-intro-active');
            locked = false;
        }

        function observeTheme() {
            if (explicitTheme || themeObserver || !window.MutationObserver) {
                return;
            }
            themeObserver = new MutationObserver(function () {
                if (!explicitTheme) {
                    applyTheme();
                }
            });
            themeObserver.observe(document.documentElement, {
                attributes: true,
                attributeFilter: ['data-theme', 'class']
            });
        }

        function focusStart() {
            const target = artButton || root;
            if (!target || typeof target.focus !== 'function') {
                return;
            }
            window.requestAnimationFrame(function () {
                target.focus({ preventScroll: true });
            });
        }

        function conceal() {
            clearTimers();
            closed = true;
            opening = false;
            root.classList.add('is-hidden');
            root.setAttribute('aria-hidden', 'true');
            root.hidden = true;
            unlockScroll();
            if (themeObserver) {
                themeObserver.disconnect();
                themeObserver = null;
            }
            if (previousFocus && previousFocus !== document.body && document.contains(previousFocus)) {
                try {
                    previousFocus.focus({ preventScroll: true });
                } catch (error) {
                }
            }
            if (onEnter) {
                onEnter();
            }
        }

        function finish(settings) {
            const animate = !settings || settings.animate !== false;
            if (closed) {
                return;
            }
            storageSet(SEEN_KEY, 'yes');
            if (!animate || prefersReducedMotion()) {
                conceal();
                return;
            }
            closed = true;
            opening = false;
            root.classList.add('is-leaving');
            later(conceal, 650);
        }

        function enter() {
            if (closed || opening || !root.classList.contains('is-revealed')) {
                return;
            }
            opening = true;
            storageSet(SEEN_KEY, 'yes');
            stopMascotVariation();
            setIntroMascotSource(MASCOT_VARIATION_SRC);
            root.classList.add('is-opening');
            const reduced = prefersReducedMotion();
            later(function () {
                finish({ animate: !reduced });
            }, reduced ? 420 : 1780);
        }

        function typeLine(line, speed) {
            const target = line ? line.querySelector('.nat-intro__prelude-text') : null;
            if (!target) {
                return;
            }
            const fullText = target.getAttribute('data-text') || '';
            let index = 0;
            line.classList.add('is-typing');
            function typeNext() {
                index += 1;
                target.textContent = fullText.slice(0, index);
                if (index < fullText.length) {
                    later(typeNext, speed);
                } else {
                    line.classList.remove('is-typing');
                    line.classList.add('is-typed');
                }
            }
            typeNext();
        }

        function resetPrelude() {
            preludeLines.forEach(function (line) {
                line.classList.remove('is-typing', 'is-typed');
                const target = line.querySelector('.nat-intro__prelude-text');
                if (target) {
                    target.textContent = '';
                }
            });
            if (preludeMascot) {
                preludeMascot.classList.remove('is-flying');
                preludeMascot.style.removeProperty('--fly-dx');
                preludeMascot.style.removeProperty('--fly-dy');
                preludeMascot.style.removeProperty('--fly-scale');
            }
            if (bookMascot) {
                bookMascot.classList.remove('is-landed');
            }
            root.classList.remove('is-cloud-away', 'is-revealing', 'is-revealed', 'is-opening', 'is-leaving');
            root.classList.add('is-prelude');
        }

        function launchMascotToBook() {
            if (!preludeMascot || !bookMascot) {
                return;
            }
            const fromRect = preludeMascot.getBoundingClientRect();
            // Temporarily measure the book mascot at its final resting position.
            let prevTransform = '';
            let prevTransition = '';
            if (introCenter) {
                prevTransform = introCenter.style.transform;
                prevTransition = introCenter.style.transition;
                introCenter.style.transition = 'none';
                introCenter.style.transform = 'none';
            }
            const toRect = bookMascot.getBoundingClientRect();
            if (introCenter) {
                introCenter.style.transform = prevTransform;
                introCenter.style.transition = prevTransition;
            }

            if (fromRect.width > 0 && toRect.width > 0) {
                const fromCx = fromRect.left + fromRect.width / 2;
                const fromCy = fromRect.top + fromRect.height / 2;
                const toCx = toRect.left + toRect.width / 2;
                const toCy = toRect.top + toRect.height / 2;
                // Prelude mascot currently renders at scale(0.92), so recover its unscaled base width.
                const baseWidth = fromRect.width / 0.92;
                const targetScale = toRect.width / baseWidth;

                preludeMascot.style.setProperty('--fly-dx', (toCx - fromCx).toFixed(1) + 'px');
                preludeMascot.style.setProperty('--fly-dy', (toCy - fromCy).toFixed(1) + 'px');
                preludeMascot.style.setProperty('--fly-scale', targetScale.toFixed(3));
            }
            preludeMascot.classList.add('is-flying');

            // Play a quick happy blink mid-flight, then return to default.
            stopMascotVariation();
            later(function () {
                if (!closed && !opening) {
                    setIntroMascotSource(MASCOT_VARIATION_SRC);
                }
            }, 240);
            later(function () {
                if (!closed && !opening) {
                    setIntroMascotSource(MASCOT_DEFAULT_SRC);
                    scheduleMascotVariation();
                }
            }, 640);
        }

        function startPrelude() {
            resetPrelude();
            setIntroMascotSource(MASCOT_DEFAULT_SRC);
            scheduleMascotVariation();

            if (prefersReducedMotion()) {
                preludeTexts.forEach(function (target) {
                    target.textContent = target.getAttribute('data-text') || '';
                });
                if (bookMascot) {
                    bookMascot.classList.add('is-landed');
                }
                root.classList.add('is-revealing');
                later(function () {
                    root.classList.add('is-revealed');
                    focusStart();
                }, 80);
                return;
            }

            later(function () {
                typeLine(preludeLines[0], 70);
            }, 350);
            later(function () {
                typeLine(preludeLines[1], 58);
            }, 900);
            later(function () {
                root.classList.add('is-cloud-away');
            }, 1750);
            later(function () {
                launchMascotToBook();
                root.classList.add('is-revealing');
            }, 2550);
            later(function () {
                if (bookMascot) {
                    bookMascot.classList.add('is-landed');
                }
                root.classList.add('is-revealed');
                focusStart();
            }, 3630);
        }

        function show() {
            clearTimers();
            closed = false;
            opening = false;
            previousFocus = document.activeElement;
            if (!root.isConnected) {
                document.body.appendChild(root);
            }
            root.hidden = false;
            root.removeAttribute('aria-hidden');
            root.classList.remove('is-opening', 'is-leaving', 'is-hidden');
            root.classList.add('is-booting');
            syncHeaderOffset();
            applyTheme();
            observeTheme();
            lockScroll();
            if (loadHandler) {
                window.removeEventListener('load', loadHandler);
                loadHandler = null;
            }
            booted = false;
            window.requestAnimationFrame(function () {
                window.requestAnimationFrame(function () {
                    bootIntro();
                });
            });
        }

        function destroy() {
            clearTimers();
            if (themeObserver) {
                themeObserver.disconnect();
                themeObserver = null;
            }
            if (headerObserver) {
                headerObserver.disconnect();
                headerObserver = null;
            }
            document.removeEventListener('keydown', onKeydown);
            window.removeEventListener('resize', syncHeaderOffset);
            if (loadHandler) {
                window.removeEventListener('load', loadHandler);
                loadHandler = null;
            }
            unlockScroll();
            root.remove();
        }

        function onKeydown(event) {
            if (event.key === 'Escape' && !closed) {
                event.preventDefault();
                finish();
            }
        }

        root.querySelectorAll('[data-intro-open]').forEach(function (button) {
            button.addEventListener('click', enter);
        });

        const skipButton = root.querySelector('[data-intro-skip]');
        if (skipButton) {
            skipButton.addEventListener('click', function () {
                finish();
            });
        }

        document.addEventListener('keydown', onKeydown);
        window.addEventListener('resize', syncHeaderOffset, { passive: true });

        if (header && window.ResizeObserver) {
            headerObserver = new ResizeObserver(syncHeaderOffset);
            headerObserver.observe(header);
        }

        syncHeaderOffset();
        applyTheme();
        observeTheme();
        lockScroll();

        // Start the intro right away instead of waiting for every page asset.
        bootIntro();

        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(syncHeaderOffset).catch(function () {
            });
        }

        const instance = {
            enter: enter,
            finish: finish,
            skip: function () {
                finish();
            },
            show: show,
            setTheme: applyTheme,
            destroy: destroy
        };

        return instance;
    }

    function autoMount() {
        const root = document.getElementById('nat-storybook-intro');
        if (!root || root.getAttribute('data-auto-mount') === 'false') {
            return;
        }
        const instance = mount({ root: root });
        if (instance) {
            window.NatStorybookIntro.current = instance;
        }
    }

    window.NatStorybookIntro = {
        mount: mount,
        replay: function () {
            storageRemove(SEEN_KEY);
            window.location.reload();
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', autoMount, { once: true });
    } else {
        autoMount();
    }
})();
