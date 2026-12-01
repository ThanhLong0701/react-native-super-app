import {createAuthProviderMock} from './AuthProvider';
import {SignInScreenMock} from './SignInScreen';

export default (module: string) => {
  switch (module) {
    case './AuthProvider':
      return createAuthProviderMock({});
    case './SignInScreen':
      return SignInScreenMock;
    default:
      throw new Error(`AuthMock: unknown module: ${module}`);
  }
};
