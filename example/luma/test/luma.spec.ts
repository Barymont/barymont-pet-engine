import { catalogTests } from '@barymont/pet-engine/testing';
import { Luma } from '../luma';

// every animation runs without errors and looks like its screenshot
catalogTests(Luma, { page: 'luma/' });
