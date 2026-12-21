(function (root) {
  function splitDocument(text) {
    const match = text.match(/^---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m);
    if (!match || match.index !== 0) return { frontmatter: [], body: text };
    return {
      frontmatter: match[1].split(/\r?\n/),
      body: text.slice(match[0].length),
    };
  }

  function renderMarkdown(markdown) {
    if (!markdown) return '';
    if (!root.marked || !root.DOMPurify) {
      console.error('Markdown-Bibliothek oder HTML-Bereinigung konnte nicht geladen werden.');
      return '<p>Der Beitragstext konnte nicht geladen werden. Bitte versuche es später erneut.</p>';
    }
    const html = root.DOMPurify.sanitize(root.marked.parse(markdown, { breaks: true }));
    const container = document.createElement('div');
    container.innerHTML = html;
    container.querySelectorAll('a').forEach((link) => {
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
    });
    return container.innerHTML;
  }

  const newsContent = { splitDocument, renderMarkdown };
  if (typeof module !== 'undefined' && module.exports) module.exports = newsContent;
  else root.newsContent = newsContent;
})(globalThis);
