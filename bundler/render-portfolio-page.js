const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {
    COPY_ATTRIBUTES, escapeHtml, linesMarkup, listMarkup, projectsMarkup, skillsMarkup,
} = require('../static/portfolio/js/apps/portfolio-markup.js');

const contentPath = path.resolve(__dirname, '../static/portfolio/js/content.js');

// One template, one address per language. /en/ borrows the files that live in /portfolio/.
const PORTFOLIO_PAGES = {
    'zh-CN': { url: 'https://lizuju.github.io/portfolio/', assetRoot: '' },
    en: { url: 'https://lizuju.github.io/en/', assetRoot: '../portfolio/' },
};

function readCopy(language) {
    const window = {};
    vm.runInNewContext(fs.readFileSync(contentPath, 'utf8'), { window });
    return window.PORTFOLIO_DATA.CONTENT[language];
}

// Writes the page's text into the HTML the way applyLanguage() does in the browser, so the page
// reads the same with and without JavaScript.
function renderPortfolioPage(template, language) {
    const { url, assetRoot } = PORTFOLIO_PAGES[language];
    const copy = readCopy(language);
    const text = (key) => {
        if (!(key in copy)) throw new Error(`content.js has no ${language} text for "${key}"`);
        return copy[key];
    };
    // Fills every element that carries the marker. The elements hold plain text, or nothing yet.
    const fill = (html, marker, render) => html.replace(
        new RegExp(`(<([a-z][a-z0-9]*)\\b[^>]*\\s${marker}(?=[\\s=>])(?:="([^"]*)")?[^>]*>)[\\s\\S]*?(?=</\\2>)`, 'g'),
        (match, openingTag, tagName, key) => openingTag + render(key)
    );

    let html = template
        .replace('<html lang="zh-CN">', `<html lang="${language}">`)
        .replaceAll('__PAGE_URL__', url);
    html = fill(html, 'data-i18n', (key) => escapeHtml(text(key)));
    html = fill(html, 'data-i18n-lines', (key) => linesMarkup(text(key)));
    html = fill(html, 'data-list', (key) => listMarkup(key, text(key)));
    html = fill(html, 'data-projects', () => projectsMarkup(copy));
    html = fill(html, 'data-skills', () => skillsMarkup(copy.skills));
    for (const [marker, attribute] of Object.entries(COPY_ATTRIBUTES)) {
        html = html.replace(new RegExp(`<[a-z][^>]*\\s${marker}="([^"]+)"[^>]*>`, 'g'), (tag, key) =>
            tag.replace(new RegExp(`(\\s${attribute}=)"[^"]*"`), (match, name) => `${name}"${escapeHtml(text(key))}"`));
    }
    if (!assetRoot) return html;
    return html
        .replace('<body>', `<body data-asset-root="${assetRoot}">`)
        .replace(/(\s(?:href|src|srcset|imagesrcset|data-[a-z-]+)=")([^"]*)"/g, (match, name, value) =>
            `${name}${value.replace(/(^|,\s*)(?=(?:assets|css|js)\/)/g, `$1${assetRoot}`)}"`);
}

module.exports = { PORTFOLIO_PAGES, renderPortfolioPage };
