import { api, boot, el, field } from '/ui.js';
const app = document.getElementById('app');
const page = el('input', { type: 'url', value: boot.page, required: true, autocomplete: 'off', maxLength: 200 });
const reason = el('select', {}, [['photo', 'It uses my photo without permission'], ['harass', 'It is threatening or harassing'], ['illegal', 'It shows something illegal'], ['other', 'Something else']].map(([v, t]) => el('option', { value: v }, t)));
const details = el('textarea', { rows: 4, maxLength: 500 });
const err = el('p', { className: 'alert', role: 'alert', hidden: true }), go = el('button', { className: 'btn', type: 'submit' }, 'Send report');
const form = el('form', { className: 'sheet', noValidate: true }, field('page', 'Link of the page', page), field('reason', 'What is wrong?', reason), field('details', 'Anything else we should know? (optional)', details), err, go);
form.onsubmit = async (e) => {
  e.preventDefault();
  err.hidden = go.disabled = true;
  try {
    await api('/api/report', { page: page.value, reason: reason.value, details: details.value });
    app.replaceChildren(el('h1', {}, 'Thank you'), el('p', { className: 'lead' }, 'We will look at this page and close it if it breaks the rules.'));
  } catch (x) { err.textContent = x.message; err.hidden = false; go.disabled = false; }
};
app.append(el('h1', {}, 'Report a page'), el('p', { className: 'lead' }, 'Tell us and we will look at it.'), form);
