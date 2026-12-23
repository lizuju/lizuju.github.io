// Markup for the homepage text that lives in content.js. The browser uses it when the language
// changes, and the build uses it to write the same text into the HTML, so the page can also be
// read by crawlers that do not run JavaScript.
const PROJECT_IMAGES = {
    robomasterAutoAim: 'project-robomaster-autoaim',
    robomasterNavigation: 'project-robomaster-navigation',
    vision: 'project-vision',
    inventory: 'project-inventory',
    retrieval: 'project-retrieval',
    resume: 'project-resume-agent',
    recommender: 'project-taac-recommender'
};
const TAG_LISTS = ['r1ExperienceStack', 'navigationExperienceStack', 'educationHighlights'];
const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

// data-i18n fills an element's text; these fill one attribute each.
export const COPY_ATTRIBUTES = {
    'data-i18n-placeholder': 'placeholder',
    'data-i18n-aria': 'aria-label',
    'data-i18n-title': 'title',
    'data-i18n-alt': 'alt',
    'data-i18n-content': 'content',
    'data-i18n-href': 'href'
};

export const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (character) => ENTITIES[character]);

const elements = (tag, items) => items.map((item) => `<${tag}>${escapeHtml(item)}</${tag}>`).join('');

export const linesMarkup = (lines) => elements('span', lines);

export const listMarkup = (name, items) => elements(TAG_LISTS.includes(name) ? 'span' : 'li', items);

export function projectsMarkup(copy, { assetRoot = '', openDetails = [] } = {}) {
    return copy.projects.map((project, index) => {
        const visual = PROJECT_IMAGES[project.visual] ? project.visual : 'vision';
        const image = `${assetRoot}assets/${PROJECT_IMAGES[visual]}`;
        const link = project.link
            ? `<a class="project-link" href="${escapeHtml(project.link)}" target="_blank" rel="noreferrer">${escapeHtml(copy.projectGitHub)}</a>`
            : '';
        // sizes starts at 1px; the page sets it to the card's real width.
        return `<article class="project-card project-card--${visual} reveal">`
            + '<picture class="project-media">'
            + `<source type="image/webp" srcset="${image}-480.webp 480w, ${image}-960.webp 960w, ${image}.webp 1672w" sizes="1px">`
            + `<img alt="${escapeHtml(project.alt || project.title)}" loading="lazy" decoding="async" width="1672" height="941" src="${image}.jpg">`
            + '</picture>'
            + '<div class="project-body">'
            + `<div class="project-index">${String(index + 1).padStart(2, '0')} / ${escapeHtml(project.period)}</div>`
            + `<h3>${escapeHtml(project.title)}</h3>`
            + `<strong class="project-role">${escapeHtml(project.role)}</strong>`
            + `<p class="result-line">${escapeHtml(project.result)}</p>`
            + `<p>${escapeHtml(project.body)}</p>`
            + `<div class="tags">${elements('span', project.tags.slice(0, 5))}</div>`
            + `<details class="project-details"${openDetails[index] ? ' open' : ''}>`
            + `<summary class="retro-button">${escapeHtml(copy.projectDetailLabel)}</summary>`
            + `<ul class="detail-list">${elements('li', project.details)}</ul>`
            + '</details>'
            + `${link}</div></article>`;
    }).join('');
}

export function skillsMarkup(skills) {
    return skills.map((skill, index) => '<article class="skill-card reveal">'
        + `<span aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>`
        + `<h3>${escapeHtml(skill.title)}</h3>`
        + `<div class="skill-items">${elements('span', skill.items)}</div></article>`).join('');
}
