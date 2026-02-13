// Enhanced Theme Manager - syncs with Firestore across all devices
(function() {
  const root = document.documentElement;
  const storageKey = 'theme-preference';
  let db = null;
  let auth = null;
  let unsubscribe = null;

  function systemPrefersDark() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function applyTheme(theme, updateUI = true) {
    if (!theme) theme = (systemPrefersDark() ? 'dark' : 'light');
    
    // Apply to DOM
    if (theme === 'dark') {
      root.setAttribute('data-theme', 'dark');
    } else {
      root.removeAttribute('data-theme');
    }
    
    // Save to localStorage for instant load on next page
    localStorage.setItem(storageKey, theme);
    
    // Update UI elements if they exist
    if (updateUI) {
      updateThemeUI(theme);
    }
  }

  function updateThemeUI(theme) {
    const isDark = theme === 'dark';
    
    // Update toggle switch if it exists
    const toggleSwitch = document.getElementById('toggleSwitch');
    if (toggleSwitch) {
      if (isDark) {
        toggleSwitch.classList.add('active');
      } else {
        toggleSwitch.classList.remove('active');
      }
    }
    
    // Update theme icon and text if they exist
    const themeIcon = document.getElementById('themeIcon');
    const themeText = document.getElementById('themeText');
    
    if (themeIcon && themeText) {
      if (isDark) {
        themeIcon.textContent = '☀️';
        themeText.textContent = 'Light Mode';
      } else {
        themeIcon.textContent = '🌙';
        themeText.textContent = 'Dark Mode';
      }
    }
  }

  function currentTheme() {
    return localStorage.getItem(storageKey) || 
           root.getAttribute('data-theme') || 
           (systemPrefersDark() ? 'dark' : 'light');
  }

  // Initialize theme immediately (before page loads)
  applyTheme(currentTheme(), false);

  // Listen for system preference changes (only if user hasn't set a preference)
  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
      const stored = localStorage.getItem(storageKey);
      if (!stored) {
        applyTheme(e.matches ? 'dark' : 'light', true);
      }
    });
  }

  // Initialize Firebase listeners when Firebase is ready
  window.initializeThemeSync = function(firebaseAuth, firebaseDb) {
    auth = firebaseAuth;
    db = firebaseDb;

    // Listen for auth state changes
    auth.onAuthStateChanged(async (user) => {
      if (user) {
        // Clean up previous listener
        if (unsubscribe) {
          unsubscribe();
        }

        // Set up real-time listener for theme changes from other devices
        unsubscribe = db.collection('users')
          .doc(user.uid)
          .collection('settings')
          .doc('preferences')
          .onSnapshot((doc) => {
            if (doc.exists && doc.data().darkMode !== undefined) {
              const firestoreTheme = doc.data().darkMode ? 'dark' : 'light';
              const localTheme = currentTheme();
              
              // Only update if different from local (avoid loops)
              if (firestoreTheme !== localTheme) {
                console.log('[Theme] Syncing from Firestore:', firestoreTheme);
                applyTheme(firestoreTheme, true);
              }
            }
          }, (error) => {
            console.error('[Theme] Error listening to theme changes:', error);
          });

        // Load initial theme from Firestore
        try {
          const doc = await db.collection('users')
            .doc(user.uid)
            .collection('settings')
            .doc('preferences')
            .get();

          if (doc.exists && doc.data().darkMode !== undefined) {
            const firestoreTheme = doc.data().darkMode ? 'dark' : 'light';
            applyTheme(firestoreTheme, true);
          } else {
            // If no preference in Firestore, save current local preference
            const localTheme = currentTheme();
            await saveThemeToFirestore(user.uid, localTheme === 'dark');
          }
        } catch (error) {
          console.error('[Theme] Error loading initial theme:', error);
        }
      } else {
        // User logged out, clean up listener
        if (unsubscribe) {
          unsubscribe();
          unsubscribe = null;
        }
      }
    });
  };

  // Save theme to Firestore
  async function saveThemeToFirestore(uid, isDark) {
    if (!db || !uid) return;

    try {
      await db.collection('users')
        .doc(uid)
        .collection('settings')
        .doc('preferences')
        .set({
          darkMode: isDark,
          lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
      
      console.log('[Theme] Saved to Firestore:', isDark ? 'dark' : 'light');
    } catch (error) {
      console.error('[Theme] Error saving theme to Firestore:', error);
    }
  }

  // Toggle theme (called by UI buttons)
  window.toggleTheme = async function() {
    const currentUser = auth ? auth.currentUser : null;
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    
    // Apply immediately to DOM and localStorage
    applyTheme(next, true);
    
    // Save to Firestore if user is logged in
    if (currentUser && db) {
      await saveThemeToFirestore(currentUser.uid, next === 'dark');
    }
    
    return next;
  };

  // Get current theme
  window.getCurrentTheme = currentTheme;

  // Apply theme to new elements (for dynamic content)
  window.applyCurrentTheme = function() {
    applyTheme(currentTheme(), true);
  };

  // Listen for DOM changes to update theme UI
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      updateThemeUI(currentTheme());
    });
  } else {
    updateThemeUI(currentTheme());
  }
})();