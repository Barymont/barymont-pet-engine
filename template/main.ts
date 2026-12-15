import { mountCatalogPage } from '@barymont/pet-engine/catalog-page';
import { MyAvatar } from './avatar.ts';

// a page with a button for each animation. background: what it will really have behind
mountCatalogPage({ ...MyAvatar, title: 'MyAvatar', background: '#fff' });
