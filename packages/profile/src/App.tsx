import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {AuthContext} from 'super-app-showcase-sdk';
import MainNavigator from './navigation/MainNavigator';
import {mockAuthContext} from '../mocks/AuthContext';

// Standalone entry only — inside the host, the real AuthProvider (auth mini
// app) provides AuthContext and the host renders MainNavigator directly.
const App = () => {
  return (
    <AuthContext.Provider value={mockAuthContext}>
      <NavigationContainer>
        <MainNavigator />
      </NavigationContainer>
    </AuthContext.Provider>
  );
};

export default App;
