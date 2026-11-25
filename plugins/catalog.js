/* PluginsCraft: the cards of every tool (apps read this to list and offer tools without loading them).
   A new tool: plugins/<id>/plugin.js (CraftPlugins.define) and a card here. Types: text html domain email ip url image file date place. */
window.CraftPluginCatalog = [
  { id: 'domain-check', name: 'Domain check', icon: '🌐', about: 'Mail records of a domain: MX, SPF, DMARC, DKIM, and what is wrong with them',
    takes: ['domain', 'email', 'url'], gives: ['report'], verbs: { domain: 'Check this domain', email: 'Check the sender’s domain', url: 'Check this site’s domain' }, group: 'Mail and network' },
  { id: 'text-clean', name: 'Text cleaner', icon: '🧹', about: 'HTML to text, quoted-printable and base64 undone, invisible characters out, spaces tidied',
    takes: ['text', 'html'], gives: ['text'], verbs: { text: 'Clean this text', html: 'This as plain text' }, group: 'Text' },
  { id: 'password', name: 'Password maker', icon: '🔑', about: 'Strong passwords and passphrases, made in this browser (nothing is sent)',
    takes: [], gives: ['text'], group: 'Security' },
];
