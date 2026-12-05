import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {colors} from 'super-app-showcase-sdk';
import type {TransferOutcome} from 'super-app-showcase-sdk';
import TransferFormScreen from '../screens/TransferFormScreen';
import TransferResultScreen from '../screens/TransferResultScreen';

export type TransferStackParamList = {
  TransferForm: undefined;
  TransferResult: {outcome: TransferOutcome};
};

const Stack = createNativeStackNavigator<TransferStackParamList>();

// The host renders this navigator inside its own stack screen, which owns the
// header ("Chuyển tiền" + back button to the Dashboard).
const MainNavigator = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: {backgroundColor: colors.background},
      }}>
      <Stack.Screen name="TransferForm" component={TransferFormScreen} />
      <Stack.Screen
        name="TransferResult"
        component={TransferResultScreen}
        options={{gestureEnabled: false}}
      />
    </Stack.Navigator>
  );
};

export default MainNavigator;
