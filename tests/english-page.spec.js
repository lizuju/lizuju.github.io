const { test, expect } = require('./fixtures/smoke.cjs');

const PAGES = [
    { path: '/portfolio/', lang: 'zh-CN', url: 'https://lizuju.github.io/portfolio/' },
    { path: '/en/', lang: 'en', url: 'https://lizuju.github.io/en/' }
];

// What a crawler without JavaScript gets: the homepage part of the HTML as served.
const servedHomepage = (page, html) => page.evaluate((source) => {
    const homepage = new DOMParser().parseFromString(source, 'text/html').querySelector('.page-shell');
    return homepage.textContent.replace(/\s+/g, ' ').trim();
}, html);

for (const { path, lang, url } of PAGES) {
    test(`${path} describes itself and carries its whole text without JavaScript`, async ({ page, request, isMobile }) => {
        test.skip(isMobile, 'the served HTML only needs one browser pass');
        const html = await (await request.get(path)).text();
        await page.goto(path);
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', url);
        await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', url);
        await expect(page.locator('[data-app-window] > .address-toolbar .address-field')).toHaveText(url);
        // Both pages list the same pair, which search engines need before they trust either.
        expect(await page.locator('link[hreflang]').evaluateAll(links => links.map(link => [link.hreflang, link.href]))).toEqual([
            ['zh', PAGES[0].url], ['en', PAGES[1].url], ['x-default', PAGES[1].url]
        ]);
        expect(await (await request.get('/sitemap.xml')).text()).toContain(`<loc>${url}</loc>`);
        const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
        expect(schema.url).toBe(url);
        expect(schema.mainEntity.name).toBe(lang === 'en' ? 'Gavin Lizuju' : '李祖钜');
        expect(schema.mainEntity.sameAs).toContain('https://github.com/lizuju');

        const served = await servedHomepage(page, html);
        const shown = await page.locator('.page-shell').evaluate(element => element.textContent.replace(/\s+/g, ' ').trim());
        expect(served).toBe(shown);
        for (const text of ['Point-LIO', '0.830964', 'HG-DAgger', 'Rectified Flow']) expect(served).toContain(text);
        if (lang === 'en') expect(served.replaceAll('中文', '')).not.toMatch(/[\u4e00-\u9fff]/);
        const title = html.match(/<title[^>]*>([^<]+)</)[1];
        await expect(page).toHaveTitle(title);
        expect(html).not.toMatch(/__[A-Z_]+__/);
    });

    test(`${path} links only to files that exist`, async ({ page, request, isMobile }) => {
        test.skip(isMobile, 'the links are the same on every screen');
        await page.goto(path);
        const files = await page.evaluate(() => {
            const values = [];
            for (const element of document.querySelectorAll('*')) {
                for (const { name, value } of element.attributes) {
                    if (/srcset$/i.test(name)) values.push(...value.split(',').map(part => part.trim().split(/\s+/)[0]));
                    else if (/^(href|src|data-(image|thumbnail|video)-src)$/.test(name)) values.push(value);
                }
            }
            return [...new Set(values.filter(value => value && !/^(#|blob:|data:)/.test(value))
                .map(value => new URL(value, document.baseURI)).filter(address => address.origin === location.origin)
                .map(address => address.pathname))];
        });
        expect(files.length).toBeGreaterThan(60);
        const missing = [];
        for (const file of files) if (!(await request.head(file)).ok()) missing.push(file);
        expect(missing).toEqual([]);
    });
}

test('/en/ opens in English whatever was chosen before, and leaves that choice alone', async ({ page, isMobile }) => {
    await page.addInitScript(() => localStorage.setItem('portfolio-lang', 'zh-CN'));
    await page.goto('/en/');
    await expect(page.locator('h1 span')).toHaveText(['Embodied AI', 'Robotics Algorithms']);
    await expect(page.locator('.project-card h3').first()).toHaveText('RoboMaster Robot Autonomous Navigation');
    expect(await page.evaluate(() => localStorage.getItem('portfolio-lang'))).toBe('zh-CN');

    // The button still switches in place, without leaving the page.
    const toggle = page.locator(isMobile ? '[data-lang-toggle]' : '[data-taskbar-lang]');
    await toggle.click();
    await expect(page.locator('h1 span')).toHaveText(['具身智能', '机器人算法']);
    await expect(page).toHaveURL(/\/en\/$/);
    const photo = page.locator('.project-media img').first();
    await photo.scrollIntoViewIfNeeded();
    await expect.poll(() => photo.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
    await toggle.click();
    await expect(page.locator('h1 span').first()).toHaveText('Embodied AI');
});

test('the footer link moves between the two addresses', async ({ context }) => {
    // A plain page: the shared fixture clears the saved language on every load, which would hide a stale one.
    const page = await context.newPage();
    await page.goto('/portfolio/');
    const link = page.locator('[data-lang-link]');
    await expect(link).toHaveText('English');
    await link.click();
    await expect(page).toHaveURL(/\/en\/$/);
    await expect(page.locator('h1 span').first()).toHaveText('Embodied AI');
    await expect(link).toHaveText('中文');
    await link.click();
    await expect(page).toHaveURL(/\/portfolio\/$/);
    await expect(page.locator('h1 span').first()).toHaveText('具身智能');
});

test('the footer link switches in place on the phone homepage inside the 3D shell', async ({ page }) => {
    await page.goto('/portfolio/?view=mobile-homepage');
    await page.locator('[data-lang-link]').click();
    await expect(page.locator('h1 span').first()).toHaveText('Embodied AI');
    await expect(page).toHaveURL(/\/portfolio\/\?view=mobile-homepage$/);
});

test('/en/ opens the apps that load their files on demand', async ({ page, isMobile }) => {
    test.skip(isMobile, 'desktop windows are only available in the desktop layout');
    await page.route('https://celestrak.org/**', route => route.fulfill({ contentType: 'application/json', body: '[]' }));
    await page.goto('/en/');
    await page.locator('[data-window-action="minimize"]').click();

    const earth = page.waitForResponse(response => response.url().endsWith('/earth-blue-marble.jpg'));
    await page.locator('.desktop-shortcut[data-open-satellite]').click();
    expect((await earth).ok()).toBe(true);
    await page.locator('[data-satellite-action="close"]').click();

    await page.locator('.desktop-shortcut[data-open-project-folder]').click();
    await expect(page.locator('[data-project-folder-window]')).toBeVisible();
    await page.evaluate(() => document.querySelector('[data-music-video]').click());
    await expect(page.locator('[data-video-preview-window] video')).toHaveAttribute('poster', '../portfolio/assets/music-portfolio/poster.webp');
    await page.evaluate(() => document.querySelector('[data-paper-preview]').click());
    await expect.poll(() => page.locator('.paper-preview-page img').first().evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
});
