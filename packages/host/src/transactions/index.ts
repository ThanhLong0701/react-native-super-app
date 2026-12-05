import {mockBackend} from '../mock-backend';
import {navigationRef} from '../navigation/navigationRef';
import {createCoordinator} from './coordinator';

let keySequence = 0;

export const coordinator = createCoordinator({
  backend: mockBackend,
  openReview: () => {
    if (navigationRef.isReady()) {
      navigationRef.navigate('TransferReview');
    }
  },
  newKey: () => `idem-${Date.now()}-${++keySequence}`,
});

export type {Workflow, WorkflowState} from './coordinator';
