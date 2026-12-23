import { COPY_ATTRIBUTES, linesMarkup, listMarkup, projectsMarkup, skillsMarkup } from './portfolio-markup.js';

(() => {
    const desktopApi = window.GavinDesktop;
    const { t } = desktopApi;
    let revealObserver;
    let projectImageObserver;

    function renderProjects(copy, openDetails) {
        const container = document.querySelector('[data-projects]');
        if (!container) return;

        projectImageObserver?.disconnect();
        projectImageObserver = new ResizeObserver(entries => {
            for (const { target, contentRect } of entries) {
                if (contentRect.width > 0) target.querySelector('source').sizes = `${Math.ceil(contentRect.width)}px`;
            }
        });
        container.innerHTML = projectsMarkup(copy, { assetRoot: desktopApi.assetRoot, openDetails });
        for (const media of container.querySelectorAll('.project-media')) {
            projectImageObserver.observe(media);
            const width = media.getBoundingClientRect().width;
            if (width > 0) media.querySelector('source').sizes = `${Math.ceil(width)}px`;
        }
    }

    // The awards list opens on the first few items of each group; the button names what it will do.
    function renderAwardsToggle() {
        const button = document.querySelector('[data-awards-toggle]');
        if (!button) return;
        const copy = t();
        button.textContent = button.getAttribute('aria-expanded') === 'true' ? copy.awardsShowLess : copy.awardsShowAll;
    }

    function setupRevealObserver() {
        const items = document.querySelectorAll('.reveal');

        if (!('IntersectionObserver' in window)) {
            items.forEach((item) => item.classList.add('visible'));
            return;
        }

        revealObserver?.disconnect();
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.16 });
        revealObserver = observer;

        items.forEach((item) => {
            item.classList.remove('visible');
            revealObserver.observe(item);
        });
    }

    function applyLanguage() {
        const copy = t();
        const currentLang = desktopApi.getLanguage();
        const windowScroll = document.querySelector('[data-window-scroll]');
        const projectCards = [...document.querySelectorAll('[data-projects] > .project-card')];
        const openDetails = projectCards.map((card) => card.querySelector('details').open);
        const anchorSelector = '.page-shell .page-main > section, .project-card, .project-body > *, .project-details summary, .project-details[open] li, .skill-card';
        const anchorCandidates = [...document.querySelectorAll(anchorSelector)];
        const viewportTop = windowScroll.getBoundingClientRect().top + windowScroll.clientTop
            + (windowScroll.closest('[data-app-window]').clientWidth <= 900 ? document.querySelector('.site-header').offsetHeight : 0);
        const readingAnchorIndex = projectCards.length && windowScroll.scrollTop > 0
            ? anchorCandidates.findLastIndex((element) => {
                const rect = element.getBoundingClientRect();
                return rect.height > 0 && rect.top <= viewportTop;
            })
            : -1;
        const readingOffset = anchorCandidates[readingAnchorIndex]?.getBoundingClientRect().top;

        document.documentElement.lang = currentLang === 'zh-CN' ? 'zh-CN' : 'en';

        document.querySelectorAll('[data-i18n]').forEach((element) => {
            const key = element.getAttribute('data-i18n');
            if (copy[key]) element.textContent = copy[key];
        });

        // Field hints, screen reader labels, hover tips, image descriptions and page metadata.
        for (const [marker, attribute] of Object.entries(COPY_ATTRIBUTES)) {
            document.querySelectorAll(`[${marker}]`).forEach((element) => {
                const key = element.getAttribute(marker);
                if (copy[key]) element.setAttribute(attribute, copy[key]);
            });
        }

        document.querySelectorAll('[data-i18n-lines]').forEach((element) => {
            element.innerHTML = linesMarkup(copy[element.getAttribute('data-i18n-lines')]);
        });
        document.querySelectorAll('[data-list]').forEach((element) => {
            element.innerHTML = listMarkup(element.dataset.list, copy[element.dataset.list]);
        });
        renderProjects(copy, openDetails);
        document.querySelector('[data-skills]').innerHTML = skillsMarkup(copy.skills);
        renderAwardsToggle();

        if (readingAnchorIndex >= 0) {
            const restoredAnchor = document.querySelectorAll(anchorSelector)[readingAnchorIndex];
            windowScroll.scrollTop += restoredAnchor.getBoundingClientRect().top - readingOffset;
        }

        window.dispatchEvent(new CustomEvent('portfolio-language-change', {
            detail: { language: currentLang }
        }));
        setupRevealObserver();
    }

    function closeMobileMenu() {
        document.body.classList.remove('menu-open');
        document.querySelector('[data-mobile-menu]')?.classList.remove('active');
        const button = document.querySelector('[data-menu-toggle]');
        if (button) {
            button.setAttribute('aria-expanded', 'false');
            button.setAttribute('aria-label', 'Open menu');
        }
    }

    function scrollPortfolioWindow(target, updateHash = false, behavior = 'smooth') {
        const windowScroll = document.querySelector('[data-window-scroll]');
        const targetElement = document.getElementById(target.slice(1));
        if (!windowScroll || !targetElement) return false;

        closeMobileMenu();
        const headerHeight = windowScroll.closest('[data-app-window]').clientWidth <= 900
            ? document.querySelector('.site-header').offsetHeight : 0;
        const top = target === '#top'
            ? 0
            : windowScroll.scrollTop
                + targetElement.getBoundingClientRect().top
                - windowScroll.getBoundingClientRect().top - windowScroll.clientTop
                - headerHeight;

        window.scrollTo(0, 0);
        windowScroll.scrollTo({ top: Math.max(0, top), behavior });

        if (updateHash && window.location.hash !== target) {
            window.history.pushState(null, '', target);
        }

        return true;
    }

    // Homepage window: the resume content, its menus and the desktop shortcut that opens it.
    function setupPortfolioWindow(manager) {
        const appWindow = document.querySelector('[data-app-window]');
        const titlebar = document.querySelector('[data-window-drag]');
        const resizeHandle = document.querySelector('[data-window-resize]');
        const taskWindow = document.querySelector('[data-task-window]');
        if (!appWindow || !titlebar || !resizeHandle || !taskWindow) return null;

        const showPortfolioWindow = (target) => manager.showWindow(appWindow, taskWindow, { target, revealTask: true });
        const entry = manager.registerWindow({
            id: 'portfolio',
            element: appWindow,
            task: taskWindow,
            titlebar,
            resizeHandle,
            actionAttribute: 'data-window-action',
            minWidth: 520,
            minHeight: 360,
            show: () => showPortfolioWindow(),
            focusTarget: () => appWindow.querySelector('[data-lang-toggle]')
        });

        const showMobileHomepage = () => {
            appWindow.classList.remove('is-maximized');
            manager.clearWindowGeometry(appWindow);
            manager.updateMaximizeButtons(appWindow, entry.maximizeSelector);
            showPortfolioWindow();
            window.requestAnimationFrame(() => {
                scrollPortfolioWindow(window.location.hash || '#top', false, 'instant');
            });
        };

        const selectPortfolioContent = () => {
            const content = appWindow.querySelector('.page-shell');
            const selection = window.getSelection();
            if (!content || !selection) return;

            const range = document.createRange();
            range.selectNodeContents(content);
            selection.removeAllRanges();
            selection.addRange(range);
        };

        manager.addMenuActions({
            'portfolio-print': () => window.print(),
            'portfolio-close': () => entry.hide('is-closed'),
            'portfolio-select-all': selectPortfolioContent,
            'clear-selection': () => window.getSelection()?.removeAllRanges(),
            'portfolio-top': () => scrollPortfolioWindow('#top', true),
            'portfolio-projects': () => scrollPortfolioWindow('#projects', true),
            'portfolio-contact': () => scrollPortfolioWindow('#contact', true),
            'portfolio-toggle-size': entry.toggleMaximize,
            'portfolio-github': () => window.open('https://github.com/lizuju', '_blank', 'noopener,noreferrer'),
            'portfolio-about': () => scrollPortfolioWindow('#top', true)
        });

        document.querySelectorAll('[data-open-window]').forEach((button) => {
            button.addEventListener('click', () => showPortfolioWindow(button.getAttribute('data-target')));
        });

        document.querySelectorAll('a[href^="#"]').forEach((link) => {
            link.addEventListener('click', (event) => {
                const target = link.getAttribute('href');
                if (!target || !scrollPortfolioWindow(target, true)) return;
                event.preventDefault();
                closeMobileMenu();
                if (link.closest('[data-mobile-menu]')) {
                    const targetElement = document.getElementById(target.slice(1));
                    targetElement.tabIndex = -1;
                    targetElement.focus({ preventScroll: true });
                }
            });
        });

        return { show: showPortfolioWindow, showMobileHomepage, entry };
    }

    function setupPortfolioInteractions() {
        const switchLanguage = () => {
            desktopApi.setLanguage(desktopApi.getLanguage() === 'zh-CN' ? 'en' : 'zh-CN');
        };
        document.querySelectorAll('[data-lang-toggle], [data-taskbar-lang]').forEach((button) => {
            button.addEventListener('click', () => {
                switchLanguage();
                applyLanguage();
            });
        });
        // The footer link opens the other language's own page. Inside the 3D room and the phone
        // homepage the page must stay where it is, so there it switches in place like the buttons.
        document.querySelector('[data-lang-link]').addEventListener('click', (event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            switchLanguage();
            if (desktopApi.getSessionContext() === 'direct' && !desktopApi.isMobileHomepage()) return;
            event.preventDefault();
            applyLanguage();
        });

        document.querySelector('[data-menu-toggle]')?.addEventListener('click', (event) => {
            const open = document.body.classList.toggle('menu-open');
            document.querySelector('[data-mobile-menu]')?.classList.toggle('active', open);
            event.currentTarget.setAttribute('aria-expanded', String(open));
            event.currentTarget.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        });

        document.querySelectorAll('a[href^="#"]').forEach((link) => {
            link.addEventListener('click', closeMobileMenu);
        });

        const contactFeedback = document.querySelector('[data-contact-feedback]');
        document.querySelectorAll('[data-copy-contact]').forEach((button) => {
            button.addEventListener('click', async () => {
                try {
                    await navigator.clipboard.writeText(button.dataset.copyContact);
                    contactFeedback.textContent = `${t().contactCopied}${button.dataset.copyContact}`;
                } catch {
                    contactFeedback.textContent = t().contactCopyFailed;
                }
            });
        });
        window.addEventListener('portfolio-language-change', () => {
            contactFeedback.textContent = '';
        });

        document.querySelector('[data-awards-toggle]')?.addEventListener('click', (event) => {
            const button = event.currentTarget;
            const columns = document.getElementById(button.getAttribute('aria-controls'));
            const expanded = button.getAttribute('aria-expanded') !== 'true';
            button.setAttribute('aria-expanded', String(expanded));
            columns?.toggleAttribute('data-awards-collapsed', !expanded);
            renderAwardsToggle();
        });
    }

    const legacyRouteMap = {
        education: 'education',
        experience: 'experience',
        'technical-skills': 'skills',
        projects: 'projects',
        awards: 'awards'
    };

    function routeLegacySkillLinks() {
        const skill = new URLSearchParams(window.location.search).get('skill');
        const section = legacyRouteMap[skill];
        if (!section) return;

        window.requestAnimationFrame(() => {
            scrollPortfolioWindow(`#${section}`, true);
        });
    }

    desktopApi.scrollPortfolioWindow = scrollPortfolioWindow;
    desktopApi.portfolio = {
        applyLanguage,
        setupPortfolioInteractions,
        routeLegacySkillLinks
    };
    desktopApi.apps.portfolio = setupPortfolioWindow;
})();
