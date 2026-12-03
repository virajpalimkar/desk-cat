// Desk Cat task catalog. Edit freely: add groups, tasks or dock apps.
//
// action types (run by the native launcher):
//   { type: 'app',  name: 'TextEdit' }        open a Mac app by name
//   { type: 'url',  url: 'https://…' }        open a link in the default browser
//   { type: 'path', path: '~/Downloads' }     open a file or folder in Finder
//   { type: 'trick', name: 'backflip' }       cat-only fun (backflip, nap, dance, chase)
//
// icon: a key from ICONS below. If that key is pinned in the dock (DOCK), the cat
// picks it up from the dock; otherwise a temporary icon pops into the dock first.

window.ICONS = {
  'TextEdit':      { app: 'TextEdit',      emoji: '📝', label: 'Notepad (TextEdit)' },
  'Notes':         { app: 'Notes',         emoji: '🗒️', label: 'Notes' },
  'Calculator':    { app: 'Calculator',    emoji: '🧮', label: 'Calculator' },
  'Calendar':      { app: 'Calendar',      emoji: '📅', label: 'Calendar' },
  'Photos':        { app: 'Photos',        emoji: '🖼️', label: 'Photos' },
  'Music':         { app: 'Music',         emoji: '🎵', label: 'Music' },
  'Safari':        { app: 'Safari',        emoji: '🧭', label: 'Safari' },
  'Google Chrome': { app: 'Google Chrome', emoji: '🌐', label: 'Chrome' },
  'Claude':        { app: 'Claude',            emoji: '✳️', label: 'Claude' },
  'Obsidian':      { app: 'Obsidian',          emoji: '💎', label: 'Obsidian' },
  'Grok':          { app: 'Grok Bot',          emoji: '🤖', label: 'Grok' },
  'Outlook':       { app: 'Microsoft Outlook', emoji: '📧', label: 'Outlook' },
  'Teams':         { app: 'Microsoft Teams',   emoji: '👥', label: 'Teams' },
  'Google':        { emoji: '🔎', label: 'Google' },
  'YouTube':       { emoji: '▶️', label: 'YouTube' },
  'Gmail':         { emoji: '✉️', label: 'Gmail' },
  'Desktop':       { path: '~/Desktop',   emoji: '🖥️', label: 'Desktop' },
  'Downloads':     { path: '~/Downloads', emoji: '📥', label: 'Downloads' },
  'Documents':     { path: '~/Documents', emoji: '📂', label: 'Documents' },
};

// Pinned in the cat's taskbar, left to right. Clicking one sends the cat to fetch it.
window.DOCK = ['Claude', 'Obsidian', 'Grok', 'Outlook', 'Teams', 'TextEdit', 'Notes', 'Calculator', 'Calendar', 'Safari', 'Google Chrome'];

window.CATALOG = [
  { id: 'work', emoji: '💼', label: 'Work & AI', tasks: [
    { id: 'claude',   icon: 'Claude',   label: 'Open Claude',   action: { type: 'app', name: 'Claude' } },
    { id: 'obsidian', icon: 'Obsidian', label: 'Open Obsidian', action: { type: 'app', name: 'Obsidian' } },
    { id: 'grok',     icon: 'Grok',     label: 'Open Grok',     action: { type: 'app', name: 'Grok Bot' } },
    { id: 'outlook',  icon: 'Outlook',  label: 'Open Outlook',  action: { type: 'app', name: 'Microsoft Outlook' } },
    { id: 'teams',    icon: 'Teams',    label: 'Open Teams',    action: { type: 'app', name: 'Microsoft Teams' } },
  ]},
  { id: 'write', emoji: '📝', label: 'Write & notes', tasks: [
    { id: 'textedit', icon: 'TextEdit', label: 'Open Notepad', desc: 'TextEdit', action: { type: 'app', name: 'TextEdit' } },
    { id: 'notes',    icon: 'Notes',    label: 'Open Notes',   action: { type: 'app', name: 'Notes' } },
  ]},
  { id: 'apps', emoji: '🧰', label: 'Everyday apps', tasks: [
    { id: 'calc',   icon: 'Calculator', label: 'Open Calculator', action: { type: 'app', name: 'Calculator' } },
    { id: 'cal',    icon: 'Calendar',   label: 'Open Calendar',   action: { type: 'app', name: 'Calendar' } },
    { id: 'photos', icon: 'Photos',     label: 'Open Photos',     action: { type: 'app', name: 'Photos' } },
    { id: 'music',  icon: 'Music',      label: 'Open Music',      action: { type: 'app', name: 'Music' } },
  ]},
  { id: 'web', emoji: '🌐', label: 'Web', tasks: [
    { id: 'safari',  icon: 'Safari',        label: 'Open Safari', action: { type: 'app', name: 'Safari' } },
    { id: 'chrome',  icon: 'Google Chrome', label: 'Open Chrome', action: { type: 'app', name: 'Google Chrome' } },
    { id: 'google',  icon: 'Google',  label: 'Search Google', action: { type: 'url', url: 'https://www.google.com' } },
    { id: 'youtube', icon: 'YouTube', label: 'Open YouTube',  action: { type: 'url', url: 'https://www.youtube.com' } },
    { id: 'gmail',   icon: 'Gmail',   label: 'Open Gmail',    action: { type: 'url', url: 'https://mail.google.com' } },
  ]},
  { id: 'folders', emoji: '📁', label: 'Folders', tasks: [
    { id: 'desktop',   icon: 'Desktop',   label: 'Open Desktop',   action: { type: 'path', path: '~/Desktop' } },
    { id: 'downloads', icon: 'Downloads', label: 'Open Downloads', action: { type: 'path', path: '~/Downloads' } },
    { id: 'documents', icon: 'Documents', label: 'Open Documents', action: { type: 'path', path: '~/Documents' } },
  ]},
  { id: 'tricks', emoji: '🐾', label: 'Cat tricks', tasks: [
    { id: 'backflip', emoji: '🤸', label: 'Do a backflip',       action: { type: 'trick', name: 'backflip' } },
    { id: 'dance',    emoji: '💃', label: 'Dance',               action: { type: 'trick', name: 'dance' } },
    { id: 'chase',    emoji: '🖱️', label: 'Chase my cursor',     action: { type: 'trick', name: 'chase' } },
    { id: 'nap',      emoji: '💤', label: 'Take a nap',          action: { type: 'trick', name: 'nap' } },
    { id: 'catnip',   emoji: '🪴', label: 'Go get catnip',       action: { type: 'trick', name: 'catnip' } },
    { id: 'grass',    emoji: '🌿', label: 'Roll in the grass',   action: { type: 'trick', name: 'grass' } },
    { id: 'bfly',     emoji: '🦋', label: 'Hunt a butterfly',    action: { type: 'trick', name: 'butterfly' } },
    { id: 'groom',    emoji: '👅', label: 'Groom',               action: { type: 'trick', name: 'groom' } },
  ]},
];
