import { catalogTests } from '@barymont/pet-engine/testing';
import { Camo } from '../camo';

// every animation runs without errors and looks like its screenshot
catalogTests(Camo, { page: 'camo/' });
