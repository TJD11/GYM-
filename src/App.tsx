import { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { AuthLoadingSpinner } from './components/AuthLoadingSpinner';
import { CheckInWorkspace } from './components/CheckInWorkspace';
import {
  ConnectedSheetSelection,
  SheetConnector,
} from './components/SheetConnector';
import { SignedOutLanding } from './components/SignedOutLanding';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/googleAuth';

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [selectedSheet, setSelectedSheet] =
    useState<ConnectedSheetSelection | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleLogin = async () => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result.ok) {
        setToken(result.accessToken);
        setUser(result.user);
        setNeedsAuth(false);
      } else {
        setAuthNotice(result.message);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleAuthExpired = useCallback((message?: string) => {
    clearAccessToken();
    setToken(null);
    setNeedsAuth(true);
    setAuthNotice(
      message ?? 'Your Google session expired. Please sign in again to continue.'
    );
  }, []);

  const handleSignOut = async () => {
    await logout();
    setSelectedSheet(null);
    setToken(null);
    setUser(null);
    setNeedsAuth(true);
    setAuthNotice(null);
  };

  if (isCheckingAuth) {
    return <AuthLoadingSpinner />;
  }

  if (needsAuth || !token || !user) {
    return (
      <SignedOutLanding
        onSignIn={handleLogin}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  if (!selectedSheet) {
    return (
      <SheetConnector
        user={user}
        accessToken={token}
        onSelectSheet={(selection) => setSelectedSheet(selection)}
        onAuthExpired={handleAuthExpired}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <CheckInWorkspace
      user={user}
      accessToken={token}
      spreadsheetMeta={selectedSheet.meta}
      activeSheetTitle={selectedSheet.sheetTitle}
      onChangeSheetTitle={(title) =>
        setSelectedSheet((prev) =>
          prev ? { ...prev, sheetTitle: title } : prev
        )
      }
      onSwitchSpreadsheet={() => setSelectedSheet(null)}
      onAuthExpired={handleAuthExpired}
      onSignOut={handleSignOut}
    />
  );
}
