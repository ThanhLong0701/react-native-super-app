import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {BridgeProvider, createMockBridge} from 'super-app-showcase-sdk';
import MainNavigator from './navigation/MainNavigator';

const mockBridge = createMockBridge();

// Standalone entry only — inside the host, MiniAppHost renders MainNavigator
// with a BridgeProvider bound to this mini app's handle.
const App = () => {
  return (
    <BridgeProvider value={mockBridge}>
      <NavigationContainer>
        <MainNavigator />
      </NavigationContainer>
    </BridgeProvider>
  );
};

export default App;
