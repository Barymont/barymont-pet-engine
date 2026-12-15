/* An avatar with a repeated id, for the error to say which part it is. */
import { mountCatalogPage } from '../src/catalog-page';
import { defineAvatar } from '../src/index';

const Broken = defineAvatar({
  tag: 'broken-avatar',
  drawing:
    '<svg viewBox="0 0 10 10"><linearGradient id="glow"><stop /></linearGradient><circle id="glow" r="5" /></svg>',
  parts: { light: '#glow' },
  states: { idle: { light: { scale: 2 } } },
});
mountCatalogPage({ ...Broken, title: 'Broken' });
