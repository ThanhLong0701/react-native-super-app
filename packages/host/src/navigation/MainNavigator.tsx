import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import DashboardScreen from '../screens/DashboardScreen';
import ErrorBoundary from '../components/ErrorBoundary';
import Placeholder from '../components/Placeholder';
import {colors} from '../theme';

export type MainStackParamList = {
  Dashboard: undefined;
  Transfer: undefined;
  Profile: undefined;
};

// Intentional for demo purposes — makes the remote loading state visible.
// Remove for production.
const randomDelay = () =>
  new Promise(resolve => setTimeout(resolve, 250 + Math.random() * 100));

const TransferApp = React.lazy(() =>
  randomDelay().then(() => import('transfer/App')),
);
const ProfileApp = React.lazy(() =>
  randomDelay().then(() => import('profile/App')),
);

const TransferScreen = () => (
  <ErrorBoundary name="Chuyển tiền">
    <React.Suspense fallback={<Placeholder label="Đang tải Chuyển tiền..." />}>
      <TransferApp />
    </React.Suspense>
  </ErrorBoundary>
);

const ProfileScreen = () => (
  <ErrorBoundary name="Hồ sơ">
    <React.Suspense fallback={<Placeholder label="Đang tải Hồ sơ..." />}>
      <ProfileApp />
    </React.Suspense>
  </ErrorBoundary>
);

const Main = createNativeStackNavigator<MainStackParamList>();

const MainNavigator = () => {
  return (
    <Main.Navigator
      screenOptions={{
        headerStyle: {backgroundColor: colors.background},
        headerTintColor: colors.onBackground,
        headerTitleStyle: {color: colors.onBackground},
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: {backgroundColor: colors.background},
      }}>
      <Main.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{title: 'Trang chủ'}}
      />
      <Main.Screen
        name="Transfer"
        component={TransferScreen}
        options={{title: 'Chuyển tiền'}}
      />
      <Main.Screen
        name="Profile"
        component={ProfileScreen}
        options={{title: 'Hồ sơ'}}
      />
    </Main.Navigator>
  );
};

export default MainNavigator;
