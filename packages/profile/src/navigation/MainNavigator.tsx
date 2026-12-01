import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {colors} from 'super-app-showcase-sdk';
import ProfileScreen from '../screens/ProfileScreen';

export type ProfileStackParamList = {
  ProfileMain: undefined;
};

const Stack = createNativeStackNavigator<ProfileStackParamList>();

// The host renders this navigator inside its own stack screen, which owns the
// header ("Hồ sơ" + back button to the Dashboard).
const MainNavigator = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: {backgroundColor: colors.background},
      }}>
      <Stack.Screen name="ProfileMain" component={ProfileScreen} />
    </Stack.Navigator>
  );
};

export default MainNavigator;
