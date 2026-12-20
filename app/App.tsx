import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { DashboardSkeleton } from './src/components/SkeletonLoader';
import { apiRequest, getAuthToken, initApiConfig, setAuthToken } from './src/api';
import { Lang } from './src/i18n';
import { Partner, User, UserRole } from './src/types';
import { ThemeProvider, useTheme } from './src/ThemeContext';
import { LandingScreen } from './src/screens/LandingScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { CustomerApp } from './src/screens/CustomerApp';
import { PartnerApp } from './src/screens/PartnerApp';
import { AdminApp } from './src/screens/AdminApp';

function AppShell() {
  const { colors, isDark } = useTheme();
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [partner, setPartner] = useState<Partner | null>(null);
  const [lang, setLang] = useState<Lang>('en');
  const [showLogin, setShowLogin] = useState(false);
  const [loginRole, setLoginRole] = useState<UserRole>('customer');
  const [preselectedServiceId, setPreselectedServiceId] = useState<string | undefined>(undefined);

  useEffect(() => {
    (async () => {
      await initApiConfig();
      if (getAuthToken()) {
        try {
          const res = await apiRequest<{ user: User; partner: Partner | null }>('/api/auth/me');
          setUser(res.user);
          setPartner(res.partner);
          if (res.user.language) setLang(res.user.language);
        } catch {
          await setAuthToken(null);
        }
      }
      setBooting(false);
    })();
  }, []);

  function toggleLang() {
    setLang((prev) => (prev === 'en' ? 'hi' : 'en'));
  }

  async function handleLogout() {
    await setAuthToken(null);
    setUser(null);
    setPartner(null);
    setShowLogin(false);
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right']}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {booting ? (
        <View style={styles.center}>
          <DashboardSkeleton />
        </View>
      ) : !user ? (
        showLogin ? (
          <LoginScreen
            lang={lang}
            initialRole={loginRole}
            onBackToHome={() => setShowLogin(false)}
            onToggleLang={toggleLang}
            onAuthenticated={(u, p) => {
              setUser(u);
              setPartner(p);
              if (u.language) setLang(u.language);
            }}
          />
        ) : (
          <LandingScreen
            lang={lang}
            onToggleLang={toggleLang}
            onOpenLogin={(role, srvId) => {
              setLoginRole(role || 'customer');
              setPreselectedServiceId(srvId);
              setShowLogin(true);
            }}
          />
        )
      ) : user.role === 'customer' ? (
        <CustomerApp
          user={user}
          lang={lang}
          initialServiceId={preselectedServiceId}
          onToggleLang={toggleLang}
          onUpdateUser={setUser}
          onLogout={handleLogout}
        />
      ) : user.role === 'admin' ? (
        <AdminApp
          user={user}
          lang={lang}
          onToggleLang={toggleLang}
          onLogout={handleLogout}
        />
      ) : partner ? (
        <PartnerApp
          user={user}
          partner={partner}
          lang={lang}
          onToggleLang={toggleLang}
          onUpdatePartner={setPartner}
          onLogout={handleLogout}
        />
      ) : (
        <LoginScreen
          lang={lang}
          onToggleLang={toggleLang}
          onAuthenticated={(u, p) => {
            setUser(u);
            setPartner(p);
          }}
        />
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <SafeAreaProvider>
        <AppShell />
      </SafeAreaProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
