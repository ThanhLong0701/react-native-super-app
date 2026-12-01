import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {colors} from 'super-app-showcase-sdk';
import type {Transaction} from 'super-app-showcase-sdk';
import TransferFormScreen from '../screens/TransferFormScreen';
import TransferSuccessScreen from '../screens/TransferSuccessScreen';

export type TransferStackParamList = {
  TransferForm: undefined;
  TransferSuccess: {transaction: Transaction};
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
        name="TransferSuccess"
        component={TransferSuccessScreen}
        options={{gestureEnabled: false}}
      />
    </Stack.Navigator>
  );
};

export default MainNavigator;
