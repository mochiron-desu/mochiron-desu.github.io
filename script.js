(() => {
    'use strict';

    const FALLBACK_BASICS = {
        name: 'Suraj S',
        handle: '@mochiron-desu',
        role: 'Full Stack Developer',
        location: 'Bengaluru, India',
        email: 'suraj2003.work@gmail.com',
        github: 'https://github.com/mochiron-desu',
        linkedin: 'https://www.linkedin.com/in/suraj2003s'
    };

    const THEME_COLORS = {
        dark: '#121110',
        light: '#F4F0E8'
    };

    /**
     * Explicit, maintainable mapping from Working Stack labels to concrete
     * search tokens verified against project stacks and experience entries.
     * Technologies without supporting evidence in data.json will accurately
     * report 0 matches rather than matching unrelated keywords.
     */
    const SKILL_MATCH_RULES = {
        'javascript (es6+)': ['javascript', 'es6'],
        'typescript': ['typescript'],
        'python': ['python'],
        'sql': ['sql', 'postgresql', 'sqlite'],
        'c++': ['c++'],
        'html5/css3': ['html5', 'css3'],
        'node.js': ['node.js', 'nodejs'],
        'express.js': ['express.js', 'express'],
        'apollo graphql (gateway & subgraph federation)': ['apollo graphql', 'graphql', 'graphql federation'],
        'react.js': ['react.js', 'react'],
        'next.js': ['next.js', 'nextjs'],
        'fastapi': ['fastapi'],
        'postgresql (reader/writer clusters)': ['postgresql', 'postgres'],
        'mysql': ['mysql'],
        'redis': ['redis'],
        'mongodb': ['mongodb'],
        'elasticsearch': ['elasticsearch'],
        'azure (data factory, blob storage, aks)': ['azure', 'azure cloud', 'azure data factory', 'azure blob storage', 'aks'],
        'docker': ['docker'],
        'kubernetes': ['kubernetes', 'aks'],
        'ci/cd pipelines': ['ci/cd'],
        'git': ['git'],
        'linux/bash': ['linux', 'bash'],
        'microservices': ['microservices'],
        'distributed systems': ['distributed'],
        'event-driven architecture': ['event-driven'],
        'geospatial analysis (gis/turf)': ['gis', 'turf.js', 'turf', 'spatial gis', 'geofencing'],
        'restful apis': ['rest', 'rest apis', 'restful'],
        'llm tooling (langchain, copilot, cursor)': ['langchain', 'copilot', 'cursor']
    };

    const state = {
        data: null,
        activeExperienceFilter: 'all',
        activeSkill: null,
        firstMatchedElement: null,
        copyResetTimer: null,
        clockTimer: null
    };

    /* ---------------- DOM & URL Helpers ---------------- */

    function createEl(tag, options = {}) {
        const el = document.createElement(tag);
        if (options.className) {
            el.className = options.className;
        }
        if (options.text !== undefined && options.text !== null) {
            el.textContent = String(options.text);
        }
        if (options.attrs) {
            for (const [key, value] of Object.entries(options.attrs)) {
                if (value !== undefined && value !== null) {
                    el.setAttribute(key, String(value));
                }
            }
        }
        if (options.dataset) {
            for (const [key, value] of Object.entries(options.dataset)) {
                if (value !== undefined && value !== null) {
                    el.dataset[key] = String(value);
                }
            }
        }
        return el;
    }

    function safeUrl(rawUrl) {
        if (typeof rawUrl !== 'string') {
            return null;
        }
        const trimmed = rawUrl.trim();
        if (!trimmed || trimmed.startsWith('TODO_')) {
            return null;
        }
        try {
            const parsed = new URL(trimmed, window.location.origin);
            if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
                return parsed.href;
            }
            return null;
        } catch (_err) {
            return null;
        }
    }

    function prefersReducedMotion() {
        return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function appendExternalArrow(anchorEl) {
        anchorEl.appendChild(createEl('span', {
            className: 'ext-arrow',
            text: '\u2197',
            attrs: { 'aria-hidden': 'true' }
        }));
        return anchorEl;
    }

    /* ---------------- 1. Theme Toggle & System Preference ---------------- */

    function getCurrentTheme() {
        return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }

    function getSystemTheme() {
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
            return 'light';
        }
        return 'dark';
    }

    function getSavedTheme() {
        try {
            const saved = localStorage.getItem('theme');
            if (saved === 'dark' || saved === 'light') {
                return saved;
            }
        } catch (_err) {
            // Storage unavailable
        }
        return null;
    }

    function applyTheme(theme, persist = true) {
        const normalized = theme === 'light' ? 'light' : 'dark';
        const isDark = normalized === 'dark';

        document.documentElement.classList.toggle('dark', isDark);
        document.documentElement.setAttribute('data-theme', normalized);

        const themeMeta = document.querySelector('meta[name="theme-color"]');
        if (themeMeta) {
            themeMeta.setAttribute('content', THEME_COLORS[normalized]);
        }

        if (persist) {
            try {
                localStorage.setItem('theme', normalized);
            } catch (_err) {
                // Ignore storage failures in restricted contexts.
            }
        }

        const toggleBtn = document.getElementById('theme-toggle');
        if (toggleBtn) {
            toggleBtn.setAttribute('aria-pressed', String(isDark));
            toggleBtn.setAttribute(
                'aria-label',
                isDark
                    ? 'Dark theme active. Switch to light theme'
                    : 'Light theme active. Switch to dark theme'
            );
            const labelEl = toggleBtn.querySelector('.theme-label');
            if (labelEl) {
                labelEl.textContent = isDark ? 'Night' : 'Day';
            }
        }
    }

    function initThemeToggle() {
        const saved = getSavedTheme();
        const initialTheme = saved || getSystemTheme();
        applyTheme(initialTheme, false);

        const toggleBtn = document.getElementById('theme-toggle');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', () => {
                const nextTheme = getCurrentTheme() === 'dark' ? 'light' : 'dark';
                applyTheme(nextTheme, true);
            });
        }

        if (window.matchMedia) {
            const mq = window.matchMedia('(prefers-color-scheme: dark)');
            const onSystemChange = (event) => {
                if (!getSavedTheme()) {
                    applyTheme(event.matches ? 'dark' : 'light', false);
                }
            };
            if (typeof mq.addEventListener === 'function') {
                mq.addEventListener('change', onSystemChange);
            }
        }
    }

    /* ---------------- 2. Mobile Navigation & Scroll-Spy ---------------- */

    function setMobileMenuOpen(isOpen, returnFocus = false) {
        const navLinks = document.getElementById('nav-links');
        const toggleBtn = document.getElementById('mobile-menu-toggle');
        if (!navLinks || !toggleBtn) {
            return;
        }

        const open = Boolean(isOpen);
        navLinks.classList.toggle('is-open', open);
        toggleBtn.setAttribute('aria-expanded', String(open));
        toggleBtn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');

        if (open) {
            const firstLink = navLinks.querySelector('a');
            if (firstLink) {
                firstLink.focus();
            }
        } else if (returnFocus) {
            toggleBtn.focus();
        }
    }

    function initMobileNav() {
        const navLinks = document.getElementById('nav-links');
        const toggleBtn = document.getElementById('mobile-menu-toggle');
        if (!navLinks || !toggleBtn) {
            return;
        }

        toggleBtn.setAttribute('aria-expanded', String(navLinks.classList.contains('is-open')));

        toggleBtn.addEventListener('click', () => {
            setMobileMenuOpen(!navLinks.classList.contains('is-open'));
        });

        navLinks.addEventListener('click', (event) => {
            const anchor = event.target instanceof Element ? event.target.closest('a') : null;
            if (anchor) {
                setMobileMenuOpen(false);
            }
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && navLinks.classList.contains('is-open')) {
                setMobileMenuOpen(false, true);
            }
        });

        const desktopMq = window.matchMedia('(min-width: 821px)');
        const onViewportChange = (mq) => {
            if (mq.matches && navLinks.classList.contains('is-open')) {
                setMobileMenuOpen(false);
            }
        };
        if (typeof desktopMq.addEventListener === 'function') {
            desktopMq.addEventListener('change', onViewportChange);
        }
    }

    function initNavScrollSpy() {
        const links = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));
        if (links.length === 0 || typeof IntersectionObserver !== 'function') {
            return;
        }

        const linkById = new Map();
        const sections = [];

        for (const link of links) {
            const id = link.getAttribute('href').slice(1);
            const section = document.getElementById(id);
            if (section) {
                linkById.set(id, link);
                sections.push(section);
            }
        }

        if (sections.length === 0) {
            return;
        }

        const setActiveLink = (activeId) => {
            for (const [id, link] of linkById.entries()) {
                const isActive = id === activeId;
                link.classList.toggle('is-active', isActive);
                if (isActive) {
                    link.setAttribute('aria-current', 'location');
                } else {
                    link.removeAttribute('aria-current');
                }
            }
        };

        const observer = new IntersectionObserver(
            (entries) => {
                const visible = entries
                    .filter((entry) => entry.isIntersecting)
                    .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
                if (visible.length > 0) {
                    setActiveLink(visible[0].target.id);
                }
            },
            {
                rootMargin: '-20% 0px -65% 0px',
                threshold: 0
            }
        );

        for (const section of sections) {
            observer.observe(section);
        }
    }

    /* ---------------- 3. Live Bengaluru IST Clock ---------------- */

    function formatIstTime(date) {
        try {
            const formatter = new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Asia/Kolkata',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false,
                hourCycle: 'h23'
            });
            let formatted = formatter.format(date);
            if (formatted.startsWith('24:')) {
                formatted = `00:${formatted.slice(3)}`;
            }
            return `${formatted} IST`;
        } catch (_err) {
            const utcMs = date.getTime() + date.getTimezoneOffset() * 60000;
            const istDate = new Date(utcMs + 330 * 60000);
            const pad = (n) => String(n).padStart(2, '0');
            return `${pad(istDate.getHours())}:${pad(istDate.getMinutes())}:${pad(istDate.getSeconds())} IST`;
        }
    }

    function initIstClock() {
        const clockEl = document.getElementById('ist-clock');
        if (!clockEl) {
            return;
        }

        const tick = () => {
            const now = new Date();
            clockEl.textContent = formatIstTime(now);
            clockEl.setAttribute('datetime', now.toISOString());
        };

        tick();
        if (state.clockTimer) {
            window.clearInterval(state.clockTimer);
        }
        state.clockTimer = window.setInterval(tick, 1000);
    }

    /* ---------------- 4. Flagship Preview / Architecture Toggles ---------------- */

    function initMediaToggles() {
        const mediaBlocks = document.querySelectorAll('.flagship-media');
        mediaBlocks.forEach((block) => {
            const buttons = Array.from(block.querySelectorAll('.media-toggle-btn[data-view-target]'));
            const panels = Array.from(block.querySelectorAll('.media-panel[data-media-panel]'));

            buttons.forEach((btn) => {
                btn.addEventListener('click', () => {
                    const targetView = btn.dataset.viewTarget;
                    buttons.forEach((otherBtn) => {
                        const isActive = otherBtn.dataset.viewTarget === targetView;
                        otherBtn.classList.toggle('is-active', isActive);
                        otherBtn.setAttribute('aria-pressed', String(isActive));
                    });
                    panels.forEach((panel) => {
                        panel.hidden = panel.dataset.mediaPanel !== targetView;
                    });
                });
            });
        });
    }

    /* ---------------- 5. Skill Matching & Cross-Highlighting ---------------- */

    function normalizeToken(value) {
        return String(value || '').trim().toLowerCase();
    }

    function escapeRegExp(value) {
        return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function getSkillSearchTerms(skill) {
        const norm = normalizeToken(skill);
        if (!norm) {
            return [];
        }
        if (SKILL_MATCH_RULES[norm]) {
            return SKILL_MATCH_RULES[norm];
        }
        return [norm];
    }

    function matchesSkillInHaystack(haystackItems, skill) {
        if (!skill) {
            return false;
        }
        const terms = getSkillSearchTerms(skill);
        const joined = haystackItems.map(normalizeToken).join(' | ');
        return terms.some((term) => {
            if (term.length < 2) {
                return false;
            }
            const pattern = new RegExp(`(?<![a-z0-9_+#])${escapeRegExp(term)}(?![a-z0-9_+#])`);
            return pattern.test(joined);
        });
    }

    function projectMatchesSkill(project, skill) {
        if (!skill || !project) {
            return false;
        }
        const fields = [
            ...(Array.isArray(project.stack) ? project.stack : []),
            project.title || '',
            project.summary || '',
            project.details || ''
        ];
        return matchesSkillInHaystack(fields, skill);
    }

    function experienceMatchesSkill(exp, skill) {
        if (!skill || !exp) {
            return false;
        }
        const fields = [
            ...(Array.isArray(exp.tags) ? exp.tags : []),
            ...(Array.isArray(exp.highlights) ? exp.highlights : []),
            exp.title || ''
        ];
        return matchesSkillInHaystack(fields, skill);
    }

    function jumpToFirstMatch() {
        const target = state.firstMatchedElement;
        if (!target) {
            return;
        }
        target.scrollIntoView({
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
            block: 'center'
        });
    }

    function applyCrossHighlight() {
        const skill = state.activeSkill;
        const projects = state.data && Array.isArray(state.data.projects) ? state.data.projects : [];
        const experiences = state.data && Array.isArray(state.data.experience) ? state.data.experience : [];
        const projectById = new Map(projects.map((proj) => [proj.id, proj]));
        const expById = new Map(experiences.map((exp) => [exp.id, exp]));

        let matchedProjects = 0;
        let matchedRoles = 0;
        let firstMatch = null;

        document.querySelectorAll('.flagship-row').forEach((row) => {
            if (!skill) {
                row.classList.remove('is-highlighted', 'is-dimmed');
                return;
            }
            const project = projectById.get(row.dataset.projectId);
            const isMatch = project ? projectMatchesSkill(project, skill) : false;
            row.classList.toggle('is-highlighted', isMatch);
            row.classList.toggle('is-dimmed', !isMatch);
            if (isMatch) {
                matchedProjects += 1;
                if (!firstMatch) {
                    firstMatch = row;
                }
            }
        });

        document.querySelectorAll('#project-index-list .index-row').forEach((row) => {
            if (!skill) {
                row.classList.remove('is-highlighted', 'is-dimmed');
                return;
            }
            const project = projectById.get(row.dataset.projectId);
            const isMatch = project ? projectMatchesSkill(project, skill) : false;
            row.classList.toggle('is-highlighted', isMatch);
            row.classList.toggle('is-dimmed', !isMatch);
            if (isMatch) {
                matchedProjects += 1;
                if (!firstMatch) {
                    firstMatch = row;
                }
            }
        });

        document.querySelectorAll('#experience-ledger .ledger-row').forEach((row) => {
            if (!skill) {
                row.classList.remove('is-highlighted', 'is-dimmed');
                return;
            }
            const exp = expById.get(row.dataset.experienceId);
            const isMatch = exp ? experienceMatchesSkill(exp, skill) : false;
            row.classList.toggle('is-highlighted', isMatch);
            row.classList.toggle('is-dimmed', !isMatch);
            const group = row.closest('.company-group');
            const isVisible = !row.hidden && (!group || !group.hidden);
            if (isMatch && isVisible) {
                matchedRoles += 1;
                if (!firstMatch) {
                    firstMatch = row;
                }
            }
        });

        state.firstMatchedElement = firstMatch;

        document.querySelectorAll('#stack-tokens .stack-token').forEach((btn) => {
            const isActive = Boolean(skill && btn.dataset.skill === skill);
            btn.classList.toggle('is-active', isActive);
            btn.setAttribute('aria-pressed', String(isActive));
        });

        const statusEl = document.getElementById('stack-status');
        const jumpBtn = document.getElementById('stack-jump-btn');
        const clearBtn = document.getElementById('stack-clear-btn');
        const stickyBar = document.getElementById('sticky-stack-bar');
        const stickySummary = document.getElementById('sticky-stack-summary');
        const stickyJump = document.getElementById('sticky-stack-jump');

        const projWord = matchedProjects === 1 ? 'project' : 'projects';
        const roleWord = matchedRoles === 1 ? 'role' : 'roles';
        const summaryText = skill
            ? `${skill}: ${matchedProjects} ${projWord}, ${matchedRoles} ${roleWord}`
            : '';

        if (statusEl) {
            statusEl.textContent = summaryText;
        }
        if (jumpBtn) {
            jumpBtn.hidden = !firstMatch;
        }
        if (clearBtn) {
            clearBtn.hidden = !skill;
        }
        if (stickyBar) {
            stickyBar.hidden = !skill;
        }
        if (stickySummary) {
            stickySummary.textContent = summaryText;
        }
        if (stickyJump) {
            stickyJump.hidden = !firstMatch;
        }
    }

    function clearSkillHighlight() {
        state.activeSkill = null;
        applyCrossHighlight();
    }

    /* ---------------- 6. Dynamic Data Hydration ---------------- */

    function renderFallbackNote(container, message) {
        if (!container) {
            return;
        }
        container.replaceChildren(
            createEl('p', {
                className: 'muted-note',
                text: message
            })
        );
    }

    function renderProjectIndex(data) {
        const container = document.getElementById('project-index-list');
        if (!container) {
            return;
        }

        const indexProjects = (Array.isArray(data.projects) ? data.projects : [])
            .filter((proj) => proj && proj.flagship === false);

        if (indexProjects.length === 0) {
            renderFallbackNote(container, 'Project index entries could not be loaded right now.');
            return;
        }

        const fragment = document.createDocumentFragment();
        for (const proj of indexProjects) {
            const projId = proj.id || 'project';
            const detailId = `project-detail-${projId}`;

            const row = createEl('article', {
                className: 'index-row',
                dataset: {
                    projectId: projId
                }
            });

            const trigger = createEl('button', {
                className: 'index-row-trigger',
                attrs: {
                    type: 'button',
                    'aria-expanded': 'false',
                    'aria-controls': detailId
                }
            });

            const stackWrap = createEl('span', { className: 'index-row-stack' });
            const stackItems = Array.isArray(proj.stack) ? proj.stack.slice(0, 4) : [];
            for (const tech of stackItems) {
                stackWrap.appendChild(createEl('span', {
                    className: 'index-stack-chip',
                    text: tech
                }));
            }

            const toggleIndicator = createEl('span', {
                className: 'index-row-toggle',
                text: '+',
                attrs: { 'aria-hidden': 'true' }
            });

            trigger.append(
                createEl('span', { className: 'index-row-title', text: proj.title || '' }),
                createEl('span', { className: 'index-row-summary', text: proj.summary || '' }),
                stackWrap,
                toggleIndicator
            );

            const detail = createEl('div', {
                className: 'index-row-detail',
                attrs: {
                    id: detailId,
                    hidden: ''
                }
            });

            if (proj.details) {
                detail.appendChild(createEl('p', {
                    className: 'index-detail-copy',
                    text: proj.details
                }));
            }

            if (Array.isArray(proj.architectureNotes) && proj.architectureNotes.length > 0) {
                const notesList = createEl('ul', { className: 'index-detail-notes' });
                for (const note of proj.architectureNotes) {
                    notesList.appendChild(createEl('li', { text: note }));
                }
                detail.appendChild(notesList);
            }

            const metaRow = createEl('div', { className: 'index-detail-meta' });
            if (Array.isArray(proj.stack) && proj.stack.length > 0) {
                metaRow.appendChild(createEl('span', {
                    className: 'index-detail-stack',
                    text: proj.stack.join(' \u00b7 ')
                }));
            }

            const linksWrap = createEl('div', { className: 'index-detail-links' });
            const links = proj.links || {};
            const githubUrl = safeUrl(links.github);
            const demoUrl = safeUrl(links.demo);

            if (githubUrl) {
                const ghLink = createEl('a', {
                    className: 'index-detail-link ext-link',
                    text: 'Source on GitHub',
                    attrs: {
                        href: githubUrl,
                        target: '_blank',
                        rel: 'noopener noreferrer'
                    }
                });
                appendExternalArrow(ghLink);
                linksWrap.appendChild(ghLink);
            }
            if (demoUrl) {
                const demoLink = createEl('a', {
                    className: 'index-detail-link ext-link',
                    text: 'Live Demo',
                    attrs: {
                        href: demoUrl,
                        target: '_blank',
                        rel: 'noopener noreferrer'
                    }
                });
                appendExternalArrow(demoLink);
                linksWrap.appendChild(demoLink);
            }
            if (!githubUrl && !demoUrl) {
                linksWrap.appendChild(createEl('span', {
                    className: 'index-detail-private index-private-note',
                    text: 'Private / internal architecture showcase'
                }));
            }

            metaRow.appendChild(linksWrap);
            detail.appendChild(metaRow);

            trigger.addEventListener('click', () => {
                const willExpand = detail.hidden;
                detail.hidden = !willExpand;
                trigger.setAttribute('aria-expanded', String(willExpand));
                row.classList.toggle('is-expanded', willExpand);
            });

            row.append(trigger, detail);
            fragment.appendChild(row);
        }

        container.replaceChildren(fragment);
    }

    /* ---------------- 7. Company-Grouped Experience & Accessible Tabs ---------------- */

    function applyExperienceFilter(category, moveFocus = false) {
        state.activeExperienceFilter = category || 'all';
        const filterContainer = document.getElementById('experience-filters');
        let activeTabId = 'tab-exp-all';

        if (filterContainer) {
            const tabs = Array.from(filterContainer.querySelectorAll('[role="tab"]'));
            tabs.forEach((tab) => {
                const isActive = (tab.dataset.category || 'all') === state.activeExperienceFilter;
                tab.classList.toggle('is-active', isActive);
                tab.setAttribute('aria-selected', String(isActive));
                tab.setAttribute('tabindex', isActive ? '0' : '-1');
                if (isActive) {
                    activeTabId = tab.id || activeTabId;
                    if (moveFocus) {
                        tab.focus();
                    }
                }
            });
        }

        const ledger = document.getElementById('experience-ledger');
        if (ledger) {
            ledger.setAttribute('aria-labelledby', activeTabId);
            ledger.querySelectorAll('.company-group').forEach((group) => {
                let anyRoleVisible = false;
                group.querySelectorAll('.ledger-row').forEach((row) => {
                    const rowCat = row.dataset.category || '';
                    const visible = state.activeExperienceFilter === 'all' || rowCat === state.activeExperienceFilter;
                    row.hidden = !visible;
                    if (visible) {
                        anyRoleVisible = true;
                    }
                });
                group.hidden = !anyRoleVisible;
            });
        }

        if (state.activeSkill) {
            applyCrossHighlight();
        }
    }

    function initExperienceTabs() {
        const filterContainer = document.getElementById('experience-filters');
        if (!filterContainer) {
            return;
        }
        const tabs = Array.from(filterContainer.querySelectorAll('[role="tab"]'));

        tabs.forEach((tab, index) => {
            tab.addEventListener('click', () => {
                applyExperienceFilter(tab.dataset.category || 'all', false);
            });

            tab.addEventListener('keydown', (event) => {
                let nextIndex = null;
                if (event.key === 'ArrowRight') {
                    nextIndex = (index + 1) % tabs.length;
                } else if (event.key === 'ArrowLeft') {
                    nextIndex = (index - 1 + tabs.length) % tabs.length;
                } else if (event.key === 'Home') {
                    nextIndex = 0;
                } else if (event.key === 'End') {
                    nextIndex = tabs.length - 1;
                }

                if (nextIndex !== null) {
                    event.preventDefault();
                    const nextTab = tabs[nextIndex];
                    applyExperienceFilter(nextTab.dataset.category || 'all', true);
                }
            });
        });
    }

    function renderExperienceLedger(data) {
        const container = document.getElementById('experience-ledger');
        if (!container) {
            return;
        }

        const roles = Array.isArray(data.experience) ? data.experience : [];
        if (roles.length === 0) {
            renderFallbackNote(container, 'Experience entries could not be loaded right now.');
            return;
        }

        // Group roles by company while preserving order
        const companyGroups = [];
        const groupMap = new Map();

        for (const exp of roles) {
            const companyKey = exp.company || 'Experience';
            let group = groupMap.get(companyKey);
            if (!group) {
                group = {
                    company: companyKey,
                    location: exp.location || '',
                    roles: []
                };
                groupMap.set(companyKey, group);
                companyGroups.push(group);
            }
            group.roles.push(exp);
        }

        const fragment = document.createDocumentFragment();

        for (const group of companyGroups) {
            const groupEl = createEl('section', {
                className: 'company-group',
                attrs: { 'aria-label': group.company }
            });

            const metaCol = createEl('div', { className: 'company-group-meta' });
            metaCol.appendChild(createEl('h3', {
                className: 'company-group-name',
                text: group.company
            }));
            if (group.location) {
                metaCol.appendChild(createEl('p', {
                    className: 'company-group-location',
                    text: group.location
                }));
            }
            const roleCountLabel = group.roles.length === 1 ? '1 role' : `${group.roles.length} roles`;
            metaCol.appendChild(createEl('p', {
                className: 'company-group-span',
                text: roleCountLabel
            }));

            const rolesCol = createEl('div', { className: 'company-roles' });

            for (const exp of group.roles) {
                const row = createEl('article', {
                    className: 'ledger-row',
                    dataset: {
                        experienceId: exp.id || '',
                        category: exp.category || 'all'
                    }
                });

                const roleHead = createEl('div', { className: 'ledger-role-head' });
                roleHead.appendChild(createEl('h4', {
                    className: 'ledger-role',
                    text: exp.title || ''
                }));
                if (exp.period) {
                    roleHead.appendChild(createEl('span', {
                        className: 'ledger-period',
                        text: exp.period
                    }));
                }
                row.appendChild(roleHead);

                if (Array.isArray(exp.highlights) && exp.highlights.length > 0) {
                    const ul = createEl('ul', { className: 'ledger-highlights' });
                    for (const item of exp.highlights) {
                        ul.appendChild(createEl('li', { text: item }));
                    }
                    row.appendChild(ul);
                }

                if (Array.isArray(exp.tags) && exp.tags.length > 0) {
                    row.appendChild(createEl('p', {
                        className: 'ledger-stack',
                        text: exp.tags.join(' \u00b7 ')
                    }));
                }

                rolesCol.appendChild(row);
            }

            groupEl.append(metaCol, rolesCol);
            fragment.appendChild(groupEl);
        }

        container.replaceChildren(fragment);
        applyExperienceFilter(state.activeExperienceFilter, false);
    }

    /* ---------------- 8. Recognition & Education Hierarchy ---------------- */

    function renderCredentials(data) {
        const container = document.getElementById('credentials');
        if (!container) {
            return;
        }

        const fragment = document.createDocumentFragment();
        fragment.appendChild(createEl('h3', {
            className: 'credentials-heading',
            text: 'Recognition & Education'
        }));

        const achievements = Array.isArray(data.achievements) ? data.achievements : [];
        const awards = achievements.filter((item) => item && item.type !== 'badge');
        const badges = achievements.filter((item) => item && item.type === 'badge');

        // 1. Primary Recognition (Employee of the Quarter / Rising Star Award)
        for (const award of awards) {
            const awardEl = createEl('div', { className: 'award-featured' });
            awardEl.appendChild(createEl('span', {
                className: 'award-kicker',
                text: 'Recognition'
            }));
            awardEl.appendChild(createEl('p', {
                className: 'award-title',
                text: award.title || ''
            }));

            const dateDisplay = award.date && !String(award.date).startsWith('TODO_')
                ? award.date
                : null;
            const metaLine = [award.issuer, dateDisplay].filter(Boolean).join(' \u00b7 ');
            if (metaLine) {
                awardEl.appendChild(createEl('p', {
                    className: 'award-meta',
                    text: metaLine
                }));
            }
            if (award.detail) {
                awardEl.appendChild(createEl('p', {
                    className: 'award-detail',
                    text: award.detail
                }));
            }
            fragment.appendChild(awardEl);
        }

        // 2. Google Cloud Skill Badges grouped into one compact secondary line
        if (badges.length > 0) {
            const badgesBlock = createEl('div', { className: 'badges-compact' });
            badgesBlock.appendChild(createEl('p', {
                className: 'badges-compact-label',
                text: 'Google Cloud Skill Badges'
            }));

            const badgesLine = createEl('p', { className: 'badges-compact-line' });
            badges.forEach((badge, idx) => {
                if (idx > 0) {
                    badgesLine.appendChild(createEl('span', {
                        className: 'badge-sep',
                        text: '\u00b7',
                        attrs: { 'aria-hidden': 'true' }
                    }));
                }

                const verifiedUrl = safeUrl(badge.verificationUrl);
                if (verifiedUrl) {
                    const link = createEl('a', {
                        className: 'ext-link',
                        text: badge.title || '',
                        attrs: {
                            href: verifiedUrl,
                            target: '_blank',
                            rel: 'noopener noreferrer'
                        }
                    });
                    appendExternalArrow(link);
                    badgesLine.appendChild(link);
                } else {
                    badgesLine.appendChild(createEl('span', {
                        text: badge.title || '',
                        dataset: badge.verificationUrl ? { todo: badge.verificationUrl } : {}
                    }));
                }
            });

            badgesBlock.appendChild(badgesLine);
            fragment.appendChild(badgesBlock);
        }

        // 3. Education
        if (data.education && typeof data.education === 'object') {
            const eduBlock = createEl('div', { className: 'credential-education' });
            if (data.education.institution) {
                eduBlock.appendChild(createEl('p', {
                    className: 'credential-institution',
                    text: data.education.institution
                }));
            }
            if (data.education.degree) {
                eduBlock.appendChild(createEl('p', {
                    className: 'credential-degree',
                    text: data.education.degree
                }));
            }
            const metaLine = [data.education.period, data.education.location].filter(Boolean).join(' \u00b7 ');
            if (metaLine) {
                eduBlock.appendChild(createEl('p', {
                    className: 'credential-period',
                    text: metaLine
                }));
            }
            fragment.appendChild(eduBlock);
        }

        container.replaceChildren(fragment);
    }

    function renderLanguages(data) {
        const container = document.getElementById('languages-list');
        if (!container) {
            return;
        }

        const languages = Array.isArray(data.languages) ? data.languages : [];
        if (languages.length === 0) {
            renderFallbackNote(container, 'Spoken language notes are unavailable.');
            return;
        }

        const fragment = document.createDocumentFragment();
        fragment.appendChild(createEl('h3', {
            className: 'credentials-heading',
            text: 'Spoken Languages'
        }));

        const list = createEl('ul', { className: 'languages-items' });
        for (const lang of languages) {
            const item = createEl('li', { className: 'language-item' });
            item.appendChild(createEl('span', {
                className: 'language-name',
                text: lang.name || ''
            }));
            if (lang.proficiency) {
                item.appendChild(createEl('span', {
                    className: 'language-proficiency',
                    text: lang.proficiency
                }));
            }
            list.appendChild(item);
        }

        fragment.appendChild(list);
        container.replaceChildren(fragment);
    }

    function renderStackTokens(data) {
        const container = document.getElementById('stack-tokens');
        if (!container) {
            return;
        }

        const categories = Array.isArray(data.skillsCategories) ? data.skillsCategories : [];
        if (categories.length === 0) {
            renderFallbackNote(container, 'Working stack tokens could not be loaded right now.');
            return;
        }

        const fragment = document.createDocumentFragment();
        for (const category of categories) {
            const group = createEl('div', {
                className: 'stack-group',
                dataset: { categoryId: category.id || '' }
            });
            group.appendChild(createEl('h3', {
                className: 'stack-group-title',
                text: category.label || ''
            }));

            const tokensWrap = createEl('div', { className: 'stack-group-tokens' });
            const skills = Array.isArray(category.skills) ? category.skills : [];
            for (const skill of skills) {
                const btn = createEl('button', {
                    className: 'stack-token',
                    text: skill,
                    attrs: {
                        type: 'button',
                        'aria-pressed': 'false'
                    },
                    dataset: {
                        skill
                    }
                });

                btn.addEventListener('click', () => {
                    state.activeSkill = state.activeSkill === skill ? null : skill;
                    applyCrossHighlight();
                });

                tokensWrap.appendChild(btn);
            }

            group.appendChild(tokensWrap);
            fragment.appendChild(group);
        }

        container.replaceChildren(fragment);
    }

    function initStackControls() {
        const clearBtn = document.getElementById('stack-clear-btn');
        const jumpBtn = document.getElementById('stack-jump-btn');
        const stickyClear = document.getElementById('sticky-stack-clear');
        const stickyJump = document.getElementById('sticky-stack-jump');

        if (clearBtn) {
            clearBtn.addEventListener('click', clearSkillHighlight);
        }
        if (stickyClear) {
            stickyClear.addEventListener('click', clearSkillHighlight);
        }
        if (jumpBtn) {
            jumpBtn.addEventListener('click', jumpToFirstMatch);
        }
        if (stickyJump) {
            stickyJump.addEventListener('click', jumpToFirstMatch);
        }
    }

    /* ---------------- 9. Contact Sync & One-Click Email Copy ---------------- */

    function syncContactLinks(data) {
        const basics = (data && data.basics) || FALLBACK_BASICS;
        const email = basics.email || FALLBACK_BASICS.email;
        const githubUrl = safeUrl(basics.github || FALLBACK_BASICS.github);
        const linkedinUrl = safeUrl(basics.linkedin || FALLBACK_BASICS.linkedin);

        const emailLink = document.getElementById('contact-email-link');
        if (emailLink && email) {
            emailLink.setAttribute('href', `mailto:${email}`);
            emailLink.textContent = email;
        }

        const githubLink = document.getElementById('contact-github-link');
        if (githubLink && githubUrl) {
            githubLink.setAttribute('href', githubUrl);
            githubLink.textContent = githubUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
            appendExternalArrow(githubLink);
        }

        const linkedinLink = document.getElementById('contact-linkedin-link');
        if (linkedinLink && linkedinUrl) {
            linkedinLink.setAttribute('href', linkedinUrl);
            linkedinLink.textContent = linkedinUrl.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
            appendExternalArrow(linkedinLink);
        }

        const resumeUrl = safeUrl(basics.resumeUrl);
        const resumeLink = document.getElementById('contact-resume-link');
        if (resumeLink && resumeUrl) {
            resumeLink.setAttribute('href', resumeUrl);
        }
    }

    function setCopyStatus(message) {
        const statusEl = document.getElementById('copy-email-status');
        if (!statusEl) {
            return;
        }
        statusEl.textContent = message;
        if (state.copyResetTimer) {
            window.clearTimeout(state.copyResetTimer);
        }
        state.copyResetTimer = window.setTimeout(() => {
            statusEl.textContent = '';
        }, 3500);
    }

    async function copyEmailToClipboard() {
        const email = (state.data && state.data.basics && state.data.basics.email) || FALLBACK_BASICS.email;

        try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function' && window.isSecureContext) {
                await navigator.clipboard.writeText(email);
                setCopyStatus('Copied to clipboard');
                return;
            }
        } catch (_err) {
            // Fall through to textarea fallback.
        }

        try {
            const textarea = document.createElement('textarea');
            textarea.value = email;
            textarea.setAttribute('readonly', '');
            textarea.style.position = 'fixed';
            textarea.style.left = '-9999px';
            textarea.style.top = '0';
            document.body.appendChild(textarea);
            textarea.select();
            const copied = document.execCommand('copy');
            document.body.removeChild(textarea);
            if (copied) {
                setCopyStatus('Copied to clipboard');
                return;
            }
        } catch (_err) {
            // Fall through to inline email status.
        }

        setCopyStatus(`Email: ${email}`);
    }

    function initCopyEmail() {
        const btn = document.getElementById('copy-email-btn');
        if (btn) {
            btn.addEventListener('click', () => {
                copyEmailToClipboard();
            });
        }
    }

    /* ---------------- 10. Data Fetch & Non-Destructive Fallback ---------------- */

    function renderDataLoadError() {
        renderFallbackNote(
            document.getElementById('project-index-list'),
            'Project index entries could not be loaded right now. Please refresh or view repositories directly on GitHub.'
        );
        renderFallbackNote(
            document.getElementById('experience-ledger'),
            'Work experience details could not be loaded right now.'
        );
        renderFallbackNote(
            document.getElementById('credentials'),
            'Recognition and education details could not be loaded right now.'
        );
        renderFallbackNote(
            document.getElementById('languages-list'),
            'Spoken languages could not be loaded right now.'
        );
        renderFallbackNote(
            document.getElementById('stack-tokens'),
            'Interactive stack tokens could not be loaded right now.'
        );
    }

    async function loadPortfolioData() {
        try {
            const response = await fetch('data.json', {
                headers: { Accept: 'application/json' }
            });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            const data = await response.json();
            if (!data || typeof data !== 'object' || !Array.isArray(data.projects) || !Array.isArray(data.experience)) {
                throw new Error('Invalid portfolio schema');
            }

            state.data = data;
            renderProjectIndex(data);
            renderExperienceLedger(data);
            renderCredentials(data);
            renderLanguages(data);
            renderStackTokens(data);
            syncContactLinks(data);
            applyCrossHighlight();
        } catch (_err) {
            renderDataLoadError();
            syncContactLinks(null);
        }
    }

    /* ---------------- Bootstrap ---------------- */

    function init() {
        initThemeToggle();
        initMobileNav();
        initNavScrollSpy();
        initIstClock();
        initMediaToggles();
        initExperienceTabs();
        initStackControls();
        initCopyEmail();
        loadPortfolioData();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
