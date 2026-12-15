import './fixture';
import { mountCatalogPage } from '../src/catalog-page';

mountCatalogPage({
  tag: 'test-avatar',
  stateEvent: 'test-state',
  title: 'Test avatar',
  states: ['idle', 'listening', 'sleeping', 'busy', 'happy'],
  expressions: ['smile'],
  gestures: ['wave', 'ping'],
  calmState: 'idle',
  background: new URLSearchParams(location.search).get('background') ?? undefined,
  links: [{ href: './react.html', text: 'React' }],
});
