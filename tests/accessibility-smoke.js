/* Run from DevTools after the app loads, or import in an accessibility test page. */
export function runAccessibilitySmokeTests(root = document) {
  const issues = [];
  const seenIds = new Set();
  root.querySelectorAll('[id]').forEach(node => { if (seenIds.has(node.id)) issues.push(`Duplicate id: #${node.id}`); seenIds.add(node.id); });
  root.querySelectorAll('button, input, select, textarea').forEach(node => {
    if (node.type === 'hidden' || node.disabled) return;
    const labelled = node.labels?.length || node.getAttribute('aria-label') || node.getAttribute('aria-labelledby') || node.title;
    if (!labelled) issues.push(`Form/control has no accessible label: ${node.outerHTML.slice(0,120)}`);
  });
  root.querySelectorAll('a[href],button').forEach(node => {
    const name = node.getAttribute('aria-label') || node.getAttribute('aria-labelledby') || node.innerText?.trim() || node.title;
    if (!name) issues.push(`Interactive element has no accessible name: ${node.outerHTML.slice(0,120)}`);
  });
  root.querySelectorAll('dialog').forEach(dialog => {
    if (!dialog.getAttribute('aria-label') && !dialog.getAttribute('aria-labelledby') && !dialog.querySelector('h1,h2,h3')) issues.push(`Dialog has no accessible name: ${dialog.id || '(no id)'}`);
  });
  if (!root.querySelector('main')) issues.push('Missing main landmark.');
  if (!root.querySelector('nav[aria-label], nav[aria-labelledby]')) issues.push('Navigation landmark should have an accessible name.');
  const result = { passed: issues.length === 0, issues };
  console.table(issues.map(issue => ({ issue })));
  if (result.passed) console.info('Accessibility smoke checks passed. This is not a substitute for screen-reader/manual testing.');
  return result;
}
