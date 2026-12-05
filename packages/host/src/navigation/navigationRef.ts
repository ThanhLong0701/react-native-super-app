import {
  createNavigationContainerRef,
  StackActions,
} from '@react-navigation/native';

export type MainStackParamList = {
  Dashboard: undefined;
  Transfer: undefined;
  Profile: undefined;
  TransferReview: undefined;
};

/** Lets host services (coordinator, broker) navigate outside of React. */
export const navigationRef = createNavigationContainerRef<MainStackParamList>();

export const goHome = () => {
  if (navigationRef.isReady() && navigationRef.canGoBack()) {
    navigationRef.dispatch(StackActions.popToTop());
  }
};
