import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import DashboardScreen from '../screens/DashboardScreen';
import MiniAppHost from '../miniapps/MiniAppHost';
import ReviewScreen from '../transactions/ReviewScreen';
import {colors} from '../theme';
import type {MainStackParamList} from './navigationRef';

export type {MainStackParamList} from './navigationRef';

const TransferScreen = () => <MiniAppHost id="transfer" />;
const ProfileScreen = () => <MiniAppHost id="profile" />;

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
      {/* Host-owned: the only place a transfer is confirmed. */}
      <Main.Screen
        name="TransferReview"
        component={ReviewScreen}
        options={{
          title: 'Xác nhận giao dịch',
          presentation: 'modal',
          gestureEnabled: false,
        }}
      />
    </Main.Navigator>
  );
};

export default MainNavigator;
