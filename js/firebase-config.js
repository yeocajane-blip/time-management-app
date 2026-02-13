// ================================================
// FIREBASE CONFIGURATION - Time Manager System
// ================================================
// Version: 4.0 - Enhanced Calendar Sync & Composite Indexes
// Last Updated: February 2026
// ================================================

/**
 * Firebase Configuration Object
 * Contains all necessary credentials for Firebase services
 */
const firebaseConfig = {
    apiKey: "AIzaSyDdumb-uPE6WHwBXFQCPNmbJhvEFJk8QXw",
    authDomain: "mobilenweb.firebaseapp.com",
    databaseURL: "https://mobilenweb-default-rtdb.firebaseio.com",
    projectId: "mobilenweb",
    storageBucket: "mobilenweb.firebasestorage.app",
    messagingSenderId: "607111737809",
    appId: "1:607111737809:web:792450cdca348fd95730f0",
    measurementId: "G-7SQ84PH2B2"
};

/**
 * Firebase Initialization Module
 * Handles safe initialization of Firebase services with enhanced calendar support
 */
const FirebaseManager = (function() {
    let db = null;
    let auth = null;
    let analytics = null;
    let realtimeDb = null;
    let initialized = false;
    let authStateListeners = [];

    /**
     * Initialize Firebase
     * @returns {boolean} Success status
     */
    function initialize() {
        try {
            // Check if Firebase SDK is loaded
            if (typeof firebase === 'undefined') {
                console.error('[Firebase] SDK not loaded. Please include Firebase scripts in your HTML.');
                console.error('[Firebase] Add these scripts before your custom scripts:');
                console.error('  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js"></script>');
                console.error('  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-auth-compat.js"></script>');
                console.error('  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore-compat.js"></script>');
                console.error('  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-database-compat.js"></script>');
                console.error('  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-analytics-compat.js"></script>');
                return false;
            }

            // Check if already initialized
            if (firebase.apps.length > 0) {
                console.log('[Firebase] Already initialized, reusing existing instance');
                db = firebase.firestore();
                auth = firebase.auth();
                realtimeDb = firebase.database();
                try {
                    analytics = firebase.analytics();
                } catch (e) {
                    console.warn('[Firebase] Analytics not available:', e.message);
                }
                initialized = true;
                setupAuthStateListener();
                return true;
            }

            // Initialize Firebase
            firebase.initializeApp(firebaseConfig);
            db = firebase.firestore();
            auth = firebase.auth();
            realtimeDb = firebase.database();
            
            // Initialize analytics if available
            try {
                analytics = firebase.analytics();
                console.log('[Firebase] ✓ Analytics initialized');
            } catch (e) {
                console.warn('[Firebase] Analytics not available:', e.message);
            }

            // Enable offline persistence
            enablePersistence();

            initialized = true;

            console.log('[Firebase] ✓ Initialized successfully');
            console.log('[Firebase] Project:', firebaseConfig.projectId);
            console.log('[Firebase] Auth Domain:', firebaseConfig.authDomain);

            // Setup auth state listener
            setupAuthStateListener();

            // Log required indexes
            logRequiredIndexes();

            return true;

        } catch (error) {
            console.error('[Firebase] ✗ Initialization failed:', error);
            console.error('[Firebase] Error details:', error.message);
            return false;
        }
    }

    /**
     * Enable offline persistence with better error handling
     */
    function enablePersistence() {
        if (!db) return;
        
        try {
            db.enablePersistence({ synchronizeTabs: true })
                .then(() => {
                    console.log('[Firebase] ✓ Offline persistence enabled');
                })
                .catch((err) => {
                    if (err.code === 'failed-precondition') {
                        console.warn('[Firebase] Persistence failed: Multiple tabs open');
                        console.warn('[Firebase] Close other tabs and reload to enable persistence');
                    } else if (err.code === 'unimplemented') {
                        console.warn('[Firebase] Persistence not available in this browser');
                    } else {
                        console.warn('[Firebase] Persistence error:', err);
                    }
                });
        } catch (e) {
            console.warn('[Firebase] Persistence error:', e.message);
        }
    }

    /**
     * Setup authentication state listener
     */
    function setupAuthStateListener() {
        if (!auth) return;

        auth.onAuthStateChanged(async (user) => {
            if (user) {
                console.log('[Firebase] User signed in:', user.email);
                
                // Update user's last seen and online status
                try {
                    await db.collection('users').doc(user.uid).set({
                        lastSeen: firebase.firestore.FieldValue.serverTimestamp(),
                        online: true,
                        email: user.email,
                        emailVerified: user.emailVerified
                    }, { merge: true });

                    // Sync user preferences from Firestore
                    try {
                        await FirebaseHelpers.syncPreferencesRealTime(user.uid);
                    } catch (prefError) {
                        console.warn('[Firebase] Could not sync preferences:', prefError);
                    }
                } catch (error) {
                    console.warn('[Firebase] Could not update user status:', error);
                }

                // Notify listeners
                authStateListeners.forEach(callback => callback(user));
            } else {
                console.log('[Firebase] User signed out');
                
                // Stop listening to preferences
                UserPreferencesManager.stopListening();
                
                authStateListeners.forEach(callback => callback(null));
            }
        });

        // Handle window close/unload
        window.addEventListener('beforeunload', () => {
            const user = auth.currentUser;
            if (user) {
                // Use sendBeacon for reliable offline status update
                const data = JSON.stringify({
                    online: false,
                    lastSeen: Date.now()
                });
                
                // Try to update via Firestore
                db.collection('users').doc(user.uid).set({
                    online: false,
                    lastSeen: firebase.firestore.FieldValue.serverTimestamp()
                }, { merge: true }).catch(() => {
                    // Ignore errors on page unload
                });
            }
        });
    }

    /**
     * Subscribe to auth state changes
     * @param {Function} callback - Callback function
     * @returns {Function} Unsubscribe function
     */
    function onAuthStateChanged(callback) {
        authStateListeners.push(callback);
        
        // Call immediately with current user
        if (auth && auth.currentUser) {
            callback(auth.currentUser);
        }

        // Return unsubscribe function
        return () => {
            const index = authStateListeners.indexOf(callback);
            if (index > -1) {
                authStateListeners.splice(index, 1);
            }
        };
    }

    /**
     * Get Firestore database instance
     * @returns {Object|null} Firestore instance or null
     */
    function getDatabase() {
        if (!initialized) {
            console.error('[Firebase] Not initialized. Call initialize() first.');
            return null;
        }
        return db;
    }

    /**
     * Get Authentication instance
     * @returns {Object|null} Auth instance or null
     */
    function getAuth() {
        if (!initialized) {
            console.error('[Firebase] Not initialized. Call initialize() first.');
            return null;
        }
        return auth;
    }

    /**
     * Get Realtime Database instance
     * @returns {Object|null} Realtime Database instance or null
     */
    function getRealtimeDatabase() {
        if (!initialized) {
            console.error('[Firebase] Not initialized. Call initialize() first.');
            return null;
        }
        return realtimeDb;
    }

    /**
     * Get Analytics instance
     * @returns {Object|null} Analytics instance or null
     */
    function getAnalytics() {
        return analytics;
    }

    /**
     * Check if Firebase is initialized
     * @returns {boolean} Initialization status
     */
    function isInitialized() {
        return initialized;
    }

    /**
     * Get current user
     * @returns {Object|null} Current user or null
     */
    function getCurrentUser() {
        if (!initialized || !auth) {
            return null;
        }
        return auth.currentUser;
    }

    /**
     * Sign out current user
     * @returns {Promise}
     */
    async function signOut() {
        if (!initialized || !auth) {
            throw new Error('Firebase not initialized');
        }

        const user = auth.currentUser;
        if (user) {
            // Update online status
            try {
                await db.collection('users').doc(user.uid).update({
                    online: false,
                    lastSeen: firebase.firestore.FieldValue.serverTimestamp()
                });
            } catch (error) {
                console.warn('[Firebase] Could not update online status:', error);
            }
        }

        return auth.signOut();
    }

    /**
     * Log analytics event
     * @param {string} eventName - Event name
     * @param {Object} eventParams - Event parameters
     */
    function logEvent(eventName, eventParams = {}) {
        if (analytics) {
            try {
                analytics.logEvent(eventName, eventParams);
            } catch (error) {
                console.warn('[Firebase] Analytics event failed:', error);
            }
        }
    }

    /**
     * Log required Firestore indexes for calendar events
     */
    function logRequiredIndexes() {
        console.log('%c[Firebase] REQUIRED COMPOSITE INDEXES', 'color: #FF9800; font-weight: bold; font-size: 14px');
        console.log('%c━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'color: #FF9800');
        console.log('%cCollection: calendarEvents', 'color: #2196F3; font-weight: bold');
        console.log('  Fields to index:');
        console.log('    1. userId (Ascending) ↑');
        console.log('    2. date (Ascending) ↑');
        console.log('    3. time (Ascending) ↑');
        console.log('');
        console.log('%cQuery scope: Collection', 'color: #4CAF50');
        console.log('');
        console.log('%cTo create this index:', 'color: #9C27B0; font-weight: bold');
        console.log('  1. Go to: https://console.firebase.google.com/project/mobilenweb/firestore/indexes');
        console.log('  2. Click "Create Index"');
        console.log('  3. Collection ID: calendarEvents');
        console.log('  4. Add fields: userId (Asc), date (Asc), time (Asc)');
        console.log('  5. Query scope: Collection');
        console.log('  6. Click "Create"');
        console.log('%c━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'color: #FF9800');
    }

    // Public API
    return {
        initialize,
        getDatabase,
        getAuth,
        getRealtimeDatabase,
        getAnalytics,
        isInitialized,
        getCurrentUser,
        signOut,
        onAuthStateChanged,
        logEvent,
        logRequiredIndexes,
        config: firebaseConfig
    };
})();

/**
 * Calendar Manager
 * Handles calendar events with proper sync between web and mobile
 */
const CalendarManager = (function() {
    let eventListeners = [];
    let unsubscribe = null;

    /**
     * Listen to calendar events for a user
     * @param {string} uid - User ID
     * @param {Function} callback - Callback function
     * @returns {Function} Unsubscribe function
     */
    function listenToCalendarEvents(uid, callback) {
        const db = FirebaseManager.getDatabase();
        if (!db) {
            console.error('[Calendar] Firestore not initialized');
            return () => {};
        }

        // Clean up existing listener
        if (unsubscribe) unsubscribe();

        unsubscribe = db.collection('calendarEvents')
            .where('userId', '==', uid)
            .orderBy('date', 'asc')
            .onSnapshot(
                (snapshot) => {
                    const events = snapshot.docs.map(doc => ({
                        id: doc.id,
                        ...doc.data(),
                        date: doc.data().date?.toDate(),
                        createdAt: doc.data().createdAt?.toDate()
                    }));
                    
                    console.log('[Calendar] Events updated:', events.length);
                    callback(events);
                    
                    // Notify all listeners
                    eventListeners.forEach(listener => {
                        try {
                            listener(events);
                        } catch (error) {
                            console.error('[Calendar] Listener error:', error);
                        }
                    });
                },
                (error) => {
                    console.error('[Calendar] Error listening to events:', error);
                    
                    // Check if it's an index error
                    if (error.code === 'failed-precondition') {
                        console.error('%c[Calendar] MISSING INDEX!', 'color: #F44336; font-weight: bold; font-size: 16px');
                        console.error('%cPlease create the required composite index:', 'color: #FF9800; font-weight: bold');
                        FirebaseManager.logRequiredIndexes();
                    }
                }
            );

        return () => {
            if (unsubscribe) unsubscribe();
        };
    }

    /**
     * Get calendar events for a specific date
     * @param {string} uid - User ID
     * @param {Date} date - Date to query
     * @returns {Promise<Array>} Array of events
     */
    async function getEventsForDate(uid, date) {
        const db = FirebaseManager.getDatabase();
        if (!db) {
            throw new Error('Firestore not initialized');
        }

        try {
            // Normalize to start of day
            const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
            const endOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59);

            const snapshot = await db.collection('calendarEvents')
                .where('userId', '==', uid)
                .where('date', '>=', firebase.firestore.Timestamp.fromDate(startOfDay))
                .where('date', '<=', firebase.firestore.Timestamp.fromDate(endOfDay))
                .orderBy('date')
                .orderBy('time')
                .get();

            return snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
                date: doc.data().date?.toDate(),
                createdAt: doc.data().createdAt?.toDate()
            }));
        } catch (error) {
            console.error('[Calendar] Error getting events for date:', error);
            
            if (error.code === 'failed-precondition') {
                console.error('%c[Calendar] MISSING INDEX!', 'color: #F44336; font-weight: bold; font-size: 16px');
                FirebaseManager.logRequiredIndexes();
            }
            
            throw error;
        }
    }

    /**
     * Create a calendar event
     * @param {Object} eventData - Event data
     * @returns {Promise<string>} Event ID
     */
    async function createEvent(eventData) {
        const db = FirebaseManager.getDatabase();
        if (!db) {
            throw new Error('Firestore not initialized');
        }

        const user = FirebaseManager.getCurrentUser();
        if (!user) {
            throw new Error('No authenticated user');
        }

        try {
            // Normalize date to remove time component
            const eventDate = new Date(
                eventData.date.getFullYear(),
                eventData.date.getMonth(),
                eventData.date.getDate()
            );

            const docRef = await db.collection('calendarEvents').add({
                userId: user.uid,
                title: eventData.title,
                time: eventData.time || null, // null = all day, otherwise "HH:mm"
                date: firebase.firestore.Timestamp.fromDate(eventDate),
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            console.log('[Calendar] Event created:', docRef.id);
            
            // Log analytics
            FirebaseManager.logEvent('calendar_event_created', {
                event_id: docRef.id,
                has_time: !!eventData.time
            });

            return docRef.id;
        } catch (error) {
            console.error('[Calendar] Error creating event:', error);
            throw error;
        }
    }

    /**
     * Update a calendar event
     * @param {string} eventId - Event ID
     * @param {Object} updates - Updates to apply
     * @returns {Promise<void>}
     */
    async function updateEvent(eventId, updates) {
        const db = FirebaseManager.getDatabase();
        if (!db) {
            throw new Error('Firestore not initialized');
        }

        try {
            // If date is being updated, normalize it
            if (updates.date) {
                const eventDate = new Date(
                    updates.date.getFullYear(),
                    updates.date.getMonth(),
                    updates.date.getDate()
                );
                updates.date = firebase.firestore.Timestamp.fromDate(eventDate);
            }

            await db.collection('calendarEvents').doc(eventId).update({
                ...updates,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            console.log('[Calendar] Event updated:', eventId);
            
            FirebaseManager.logEvent('calendar_event_updated', {
                event_id: eventId
            });
        } catch (error) {
            console.error('[Calendar] Error updating event:', error);
            throw error;
        }
    }

    /**
     * Delete a calendar event
     * @param {string} eventId - Event ID
     * @returns {Promise<void>}
     */
    async function deleteEvent(eventId) {
        const db = FirebaseManager.getDatabase();
        if (!db) {
            throw new Error('Firestore not initialized');
        }

        try {
            await db.collection('calendarEvents').doc(eventId).delete();
            console.log('[Calendar] Event deleted:', eventId);
            
            FirebaseManager.logEvent('calendar_event_deleted', {
                event_id: eventId
            });
        } catch (error) {
            console.error('[Calendar] Error deleting event:', error);
            throw error;
        }
    }

    /**
     * Subscribe to calendar event changes
     * @param {Function} callback - Callback function
     * @returns {Function} Unsubscribe function
     */
    function onEventsChange(callback) {
        eventListeners.push(callback);
        
        return () => {
            const index = eventListeners.indexOf(callback);
            if (index > -1) {
                eventListeners.splice(index, 1);
            }
        };
    }

    /**
     * Get events grouped by date
     * @param {Array} events - Array of events
     * @returns {Object} Events grouped by date string (YYYY-MM-DD)
     */
    function groupEventsByDate(events) {
        return events.reduce((acc, event) => {
            if (!event.date) return acc;
            
            const dateKey = event.date.toISOString().split('T')[0];
            if (!acc[dateKey]) {
                acc[dateKey] = [];
            }
            acc[dateKey].push(event);
            
            // Sort events within each date by time
            acc[dateKey].sort((a, b) => {
                if (!a.time && !b.time) return 0;
                if (!a.time) return -1;
                if (!b.time) return 1;
                return a.time.localeCompare(b.time);
            });
            
            return acc;
        }, {});
    }

    return {
        listenToCalendarEvents,
        getEventsForDate,
        createEvent,
        updateEvent,
        deleteEvent,
        onEventsChange,
        groupEventsByDate
    };
})();

/**
 * User Preferences Manager
 * Handles dark mode, theme, and other UI preferences with real-time sync
 */
const UserPreferencesManager = (function() {
    let preferences = {
        darkMode: false,
        notifications: true,
        timerSound: 'default',
        language: 'English',
        theme: 'light'
    };
    
    let preferenceListeners = [];
    let prefUnsubscribe = null;

    /**
     * Update UI based on preferences
     */
    function applyPreferences() {
        // Apply dark mode
        const isDark = preferences.darkMode === true;
        if (isDark) {
            document.body.classList.add('dark-mode');
            document.documentElement.setAttribute('data-theme', 'dark');
            localStorage.setItem('theme-preference', 'dark');
        } else {
            document.body.classList.remove('dark-mode');
            document.documentElement.setAttribute('data-theme', 'light');
            localStorage.setItem('theme-preference', 'light');
        }

        // Apply other preferences
        document.documentElement.style.setProperty('--language', `'${preferences.language}'`);
        
        console.log('[UserPreferences] Applied preferences:', preferences);
    }

    /**
     * Update preferences and notify listeners
     */
    function updatePreferences(newPrefs) {
        preferences = { ...preferences, ...newPrefs };
        applyPreferences();
        
        // Notify all listeners
        preferenceListeners.forEach(callback => {
            try {
                callback(preferences);
            } catch (error) {
                console.error('[UserPreferences] Listener error:', error);
            }
        });
    }

    /**
     * Subscribe to preference changes
     */
    function onPreferencesChange(callback) {
        preferenceListeners.push(callback);
        callback(preferences);
        
        return () => {
            const idx = preferenceListeners.indexOf(callback);
            if (idx > -1) preferenceListeners.splice(idx, 1);
        };
    }

    /**
     * Listen to real-time preference changes from Firestore
     */
    function listenToRemotePreferences(uid) {
        const db = FirebaseManager.getDatabase();
        if (!db) {
            console.error('[UserPreferences] Firestore not initialized');
            return;
        }

        // Clean up existing listener
        if (prefUnsubscribe) prefUnsubscribe();

        prefUnsubscribe = db.collection('userPreferences')
            .doc(uid)
            .onSnapshot((snapshot) => {
                if (snapshot.exists) {
                    const data = snapshot.data();
                    console.log('[UserPreferences] Synced from Firestore:', data);
                    updatePreferences(data);
                } else {
                    console.log('[UserPreferences] No preferences found, using defaults');
                }
            }, (error) => {
                console.warn('[UserPreferences] Error listening to preferences:', error);
                // Fallback to localStorage
                const saved = localStorage.getItem('user-preferences');
                if (saved) {
                    try {
                        updatePreferences(JSON.parse(saved));
                    } catch (e) {
                        console.error('[UserPreferences] Failed to parse saved preferences:', e);
                    }
                }
            });
    }

    /**
     * Stop listening to remote preferences
     */
    function stopListening() {
        if (prefUnsubscribe) {
            prefUnsubscribe();
            prefUnsubscribe = null;
        }
    }

    /**
     * Get current preferences
     */
    function getPreferences() {
        return { ...preferences };
    }

    /**
     * Check if dark mode is enabled
     */
    function isDarkMode() {
        return preferences.darkMode === true;
    }

    // Load saved preferences on initialization
    function initialize() {
        const saved = localStorage.getItem('user-preferences');
        if (saved) {
            try {
                const savedPrefs = JSON.parse(saved);
                updatePreferences(savedPrefs);
                console.log('[UserPreferences] Loaded from localStorage');
            } catch (error) {
                console.error('[UserPreferences] Failed to load preferences:', error);
            }
        }
    }

    initialize();

    return {
        getPreferences,
        updatePreferences,
        onPreferencesChange,
        listenToRemotePreferences,
        stopListening,
        isDarkMode,
        applyPreferences
    };
})();

/**
 * Helper Functions for Common Firebase Operations
 */
const FirebaseHelpers = {
    /**
     * Get user profile from Firestore
     * @param {string} uid - User ID
     * @returns {Promise<Object>} User profile data
     */
    async getUserProfile(uid) {
        const db = FirebaseManager.getDatabase();
        if (!db) throw new Error('Firestore not initialized');
        
        try {
            const doc = await db.collection('users').doc(uid).get();
            return doc.exists ? { id: doc.id, ...doc.data() } : null;
        } catch (error) {
            console.error('[Firebase] Error getting user profile:', error);
            throw error;
        }
    },

    /**
     * Create user profile with role
     * @param {string} uid - User ID
     * @param {Object} data - User data
     * @returns {Promise}
     */
    async createUserProfile(uid, data) {
        const db = FirebaseManager.getDatabase();
        if (!db) throw new Error('Firestore not initialized');
        
        const userData = {
            uid: uid,
            email: data.email,
            fullName: data.fullName || '',
            displayName: data.displayName || data.fullName || '',
            role: data.role || 'user',
            photoURL: data.photoURL || null,
            phoneNumber: data.phoneNumber || null,
            emailVerified: data.emailVerified || false,
            online: true,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            lastSeen: firebase.firestore.FieldValue.serverTimestamp(),
            ...data
        };

        console.log('[Firebase] Creating user profile:', userData);
        
        try {
            await db.collection('users').doc(uid).set(userData);
            console.log('[Firebase] User profile created successfully');
            
            // Create default preferences
            await this.createDefaultPreferences(uid);
            
            return userData;
        } catch (error) {
            console.error('[Firebase] Error creating user profile:', error);
            throw error;
        }
    },

    /**
     * Create default preferences for user
     * @param {string} uid - User ID
     * @returns {Promise}
     */
    async createDefaultPreferences(uid) {
        const db = FirebaseManager.getDatabase();
        if (!db) throw new Error('Firestore not initialized');
        
        const defaultPrefs = {
            darkMode: false,
            notifications: true,
            timerSound: 'default',
            sound: true,
            vibration: 'Default',
            language: 'English',
            theme: 'light',
            volume: 0.7,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        try {
            await db.collection('userPreferences').doc(uid).set(defaultPrefs);
            console.log('[Firebase] Default preferences created for user:', uid);
            return defaultPrefs;
        } catch (error) {
            console.error('[Firebase] Error creating default preferences:', error);
            throw error;
        }
    },

    /**
     * Update user preferences
     * @param {string} uid - User ID
     * @param {Object} prefs - Preferences to update
     * @returns {Promise}
     */
    async updateUserPreferences(uid, prefs) {
        const db = FirebaseManager.getDatabase();
        if (!db) throw new Error('Firestore not initialized');
        
        try {
            await db.collection('userPreferences').doc(uid).set({
                ...prefs,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
            
            console.log('[Firebase] Preferences updated for user:', uid, prefs);
            
            // Update local preferences manager
            UserPreferencesManager.updatePreferences(prefs);
            
            // Save to localStorage as backup
            localStorage.setItem('user-preferences', JSON.stringify(prefs));
        } catch (error) {
            console.error('[Firebase] Error updating preferences:', error);
            throw error;
        }
    },

    /**
     * Get user preferences (from userPreferences collection)
     * @param {string} uid - User ID
     * @returns {Promise<Object>}
     */
    async getUserPreferences(uid) {
        const db = FirebaseManager.getDatabase();
        if (!db) throw new Error('Firestore not initialized');
        
        try {
            const doc = await db.collection('userPreferences').doc(uid).get();
            if (!doc.exists) {
                // Create default preferences if they don't exist
                await this.createDefaultPreferences(uid);
                return await this.getUserPreferences(uid);
            }
            return doc.data();
        } catch (error) {
            console.error('[Firebase] Error getting user preferences:', error);
            throw error;
        }
    },

    /**
     * Listen to user preferences changes (real-time)
     * @param {string} uid - User ID
     * @returns {Promise}
     */
    async syncPreferencesRealTime(uid) {
        try {
            // First load preferences from Firestore
            const prefs = await this.getUserPreferences(uid);
            UserPreferencesManager.updatePreferences(prefs);
            
            // Then listen for real-time changes
            UserPreferencesManager.listenToRemotePreferences(uid);
            
            console.log('[Firebase] Preferences synced and listening for changes');
        } catch (error) {
            console.error('[Firebase] Error syncing preferences:', error);
            throw error;
        }
    },

    /**
     * Update user profile
     * @param {string} uid - User ID
     * @param {Object} data - Data to update
     * @returns {Promise}
     */
    async updateUserProfile(uid, data) {
        const db = FirebaseManager.getDatabase();
        if (!db) throw new Error('Firestore not initialized');
        
        // Don't allow role updates through this method
        const { role, ...updateData } = data;
        
        try {
            await db.collection('users').doc(uid).update({
                ...updateData,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            console.log('[Firebase] User profile updated:', uid);
        } catch (error) {
            console.error('[Firebase] Error updating user profile:', error);
            throw error;
        }
    },

    /**
     * Check if user is admin
     * @param {string} uid - User ID
     * @returns {Promise<boolean>}
     */
    async isAdmin(uid) {
        try {
            const profile = await this.getUserProfile(uid);
            const isAdmin = profile?.role === 'admin';
            console.log('[Firebase] Admin check for', uid, ':', isAdmin);
            return isAdmin;
        } catch (error) {
            console.error('[Firebase] Error checking admin status:', error);
            return false;
        }
    },

    /**
     * Get all tasks for a user
     * @param {string} uid - User ID
     * @param {number} limit - Maximum number of tasks
     * @returns {Promise<Array>}
     */
    async getUserTasks(uid, limit = 100) {
        const db = FirebaseManager.getDatabase();
        if (!db) throw new Error('Firestore not initialized');
        
        try {
            const snapshot = await db.collection('tasks')
                .where('userId', '==', uid)
                .orderBy('createdAt', 'desc')
                .limit(limit)
                .get();
            
            return snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
                createdAt: doc.data().createdAt?.toDate(),
                updatedAt: doc.data().updatedAt?.toDate(),
                dueDate: doc.data().dueDate?.toDate()
            }));
        } catch (error) {
            console.error('[Firebase] Error getting user tasks:', error);
            throw error;
        }
    },

    /**
     * Create a new task
     * @param {string} uid - User ID
     * @param {Object} taskData - Task data
     * @returns {Promise<string>} Task ID
     */
    async createTask(uid, taskData) {
        const db = FirebaseManager.getDatabase();
        if (!db) throw new Error('Firestore not initialized');
        
        const task = {
            userId: uid,
            title: taskData.title,
            description: taskData.description || '',
            status: taskData.status || 'pending',
            priority: taskData.priority || 'medium',
            dueDate: taskData.dueDate ? firebase.firestore.Timestamp.fromDate(taskData.dueDate) : null,
            tags: taskData.tags || [],
            completed: false,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            ...taskData
        };

        try {
            const docRef = await db.collection('tasks').add(task);
            console.log('[Firebase] Task created:', docRef.id);
            
            FirebaseManager.logEvent('task_created', {
                task_id: docRef.id,
                priority: task.priority
            });
            
            return docRef.id;
        } catch (error) {
            console.error('[Firebase] Error creating task:', error);
            throw error;
        }
    },

    /**
     * Update a task
     * @param {string} taskId - Task ID
     * @param {Object} updates - Updates to apply
     * @returns {Promise}
     */
    async updateTask(taskId, updates) {
        const db = FirebaseManager.getDatabase();
        if (!db) throw new Error('Firestore not initialized');
        
        try {
            // Convert dates if present
            if (updates.dueDate) {
                updates.dueDate = firebase.firestore.Timestamp.fromDate(updates.dueDate);
            }
            
            await db.collection('tasks').doc(taskId).update({
                ...updates,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            console.log('[Firebase] Task updated:', taskId);
        } catch (error) {
            console.error('[Firebase] Error updating task:', error);
            throw error;
        }
    },

    /**
     * Delete a task
     * @param {string} taskId - Task ID
     * @returns {Promise}
     */
    async deleteTask(taskId) {
        const db = FirebaseManager.getDatabase();
        if (!db) throw new Error('Firestore not initialized');
        
        try {
            await db.collection('tasks').doc(taskId).delete();
            console.log('[Firebase] Task deleted:', taskId);
            
            FirebaseManager.logEvent('task_deleted', {
                task_id: taskId
            });
        } catch (error) {
            console.error('[Firebase] Error deleting task:', error);
            throw error;
        }
    },

    /**
     * Get user statistics
     * @param {string} uid - User ID
     * @returns {Promise<Object>}
     */
    async getUserStatistics(uid) {
        const db = FirebaseManager.getDatabase();
        if (!db) throw new Error('Firestore not initialized');
        
        try {
            const tasks = await this.getUserTasks(uid);
            
            const completedTasks = tasks.filter(t => t.completed).length;
            const totalTasks = tasks.length;
            
            return {
                totalTasks,
                completedTasks,
                pendingTasks: totalTasks - completedTasks,
                completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
            };
        } catch (error) {
            console.error('[Firebase] Error getting user statistics:', error);
            throw error;
        }
    }
};

// Auto-initialize when script loads
(function() {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            FirebaseManager.initialize();
        });
    } else {
        FirebaseManager.initialize();
    }
})();

// Export for global use
window.FirebaseManager = FirebaseManager;
window.FirebaseHelpers = FirebaseHelpers;
window.UserPreferencesManager = UserPreferencesManager;
window.CalendarManager = CalendarManager;

// Legacy support - expose db and auth globally
window.db = null;
window.auth = null;
window.realtimeDb = null;

// Update global references after initialization
setTimeout(function() {
    if (FirebaseManager.isInitialized()) {
        window.db = FirebaseManager.getDatabase();
        window.auth = FirebaseManager.getAuth();
        window.realtimeDb = FirebaseManager.getRealtimeDatabase();
    }
}, 100);

// ================================================
// CONSOLE INFO
// ================================================
console.log('%c[Firebase Config] Loaded v5.0 - Enhanced Calendar Sync with Composite Indexes', 'color: #4CAF50; font-weight: bold; font-size: 14px');
console.log('%c━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'color: #4CAF50');

console.log('%cCalendarManager API (NEW):', 'color: #FF5722; font-weight: bold');
console.log('  📅 listenToCalendarEvents(uid, callback) - Real-time event sync');
console.log('  📅 getEventsForDate(uid, date)           - Get events for specific date');
console.log('  📅 createEvent(eventData)                - Create calendar event');
console.log('  📅 updateEvent(eventId, updates)         - Update calendar event');
console.log('  📅 deleteEvent(eventId)                  - Delete calendar event');
console.log('  📅 onEventsChange(callback)              - Subscribe to event changes');
console.log('  📅 groupEventsByDate(events)             - Group events by date');
console.log('');

console.log('%cUserPreferencesManager API:', 'color: #9C27B0; font-weight: bold');
console.log('  🎨 getPreferences()                      - Get current preferences');
console.log('  🎨 updatePreferences(prefs)              - Update local preferences');
console.log('  🎨 onPreferencesChange(cb)               - Listen for preference changes');
console.log('  🎨 listenToRemotePreferences(uid)        - Sync with Firestore');
console.log('  🎨 isDarkMode()                          - Check if dark mode enabled');
console.log('  🎨 applyPreferences()                    - Apply preferences to DOM');
console.log('');

console.log('%cFirebaseManager API:', 'color: #2196F3; font-weight: bold');
console.log('  ✓ initialize()                           - Initialize Firebase');
console.log('  ✓ getDatabase()                          - Get Firestore instance');
console.log('  ✓ getAuth()                              - Get Auth instance');
console.log('  ✓ getRealtimeDatabase()                  - Get Realtime DB instance');
console.log('  ✓ getAnalytics()                         - Get Analytics instance');
console.log('  ✓ isInitialized()                        - Check initialization status');
console.log('  ✓ getCurrentUser()                       - Get current user');
console.log('  ✓ signOut()                              - Sign out user');
console.log('  ✓ onAuthStateChanged(cb)                 - Listen to auth changes');
console.log('  ✓ logEvent(name, params)                 - Log analytics event');
console.log('  ✓ logRequiredIndexes()                   - Show required Firestore indexes');
console.log('');

console.log('%cFirebaseHelpers API:', 'color: #FF9800; font-weight: bold');
console.log('  📱 User Management:');
console.log('    • getUserProfile(uid)');
console.log('    • createUserProfile(uid, data)');
console.log('    • updateUserProfile(uid, data)');
console.log('    • isAdmin(uid)');
console.log('');
console.log('  ⚙️  Preferences Management:');
console.log('    • getUserPreferences(uid)');
console.log('    • createDefaultPreferences(uid)');
console.log('    • updateUserPreferences(uid, prefs)');
console.log('    • syncPreferencesRealTime(uid) ⭐');
console.log('');
console.log('  ✅ Task Management:');
console.log('    • getUserTasks(uid, limit)');
console.log('    • createTask(uid, taskData)');
console.log('    • updateTask(taskId, updates)');
console.log('    • deleteTask(taskId)');
console.log('');
console.log('  📊 Analytics:');
console.log('    • getUserStatistics(uid)');
console.log('%c━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'color: #4CAF50');
console.log('%c💡 TIP: Use CalendarManager.listenToCalendarEvents(uid, callback) to sync calendar between web and mobile!', 'color: #FFC107; font-weight: bold');
console.log('%c⚠️  IMPORTANT: Create the required composite index in Firebase Console!', 'color: #F44336; font-weight: bold');