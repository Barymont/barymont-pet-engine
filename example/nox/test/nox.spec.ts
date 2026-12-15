import { catalogTests } from '@barymont/pet-engine/testing';
import { Nox } from '../nox';

// every animation runs without errors and looks like its screenshot
catalogTests(Nox, { page: 'nox/' });
