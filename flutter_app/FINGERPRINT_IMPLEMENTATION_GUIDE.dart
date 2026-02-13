// ==================== FINGERPRINT AUTHENTICATION CODE ====================
// Add this to your main.dart or create a separate service file
// This is the complete implementation for fingerprint authentication with Firebase

import 'package:local_auth/local_auth.dart';
import 'package:shared_preferences/shared_preferences.dart';

class BiometricAuthService {
  static final LocalAuthentication _localAuth = LocalAuthentication();

  // Check if device supports biometric authentication
  static Future<bool> canUseBiometrics() async {
    try {
      return await _localAuth.canCheckBiometrics;
    } catch (e) {
      print('Error checking biometrics availability: $e');
      return false;
    }
  }

  // Get list of available biometric types
  static Future<List<BiometricType>> getAvailableBiometrics() async {
    try {
      return await _localAuth.getAvailableBiometrics();
    } catch (e) {
      print('Error getting available biometrics: $e');
      return [];
    }
  }

  // Authenticate with fingerprint/biometric
  static Future<bool> authenticateWithBiometric({
    required String localizedReason,
    bool useErrorDialogs = true,
    bool stickyAuth = false,
  }) async {
    try {
      final isAuthenticated = await _localAuth.authenticate(
        localizedReason: localizedReason,
        options: AuthenticationOptions(
          stickyAuth: stickyAuth,
          biometricOnly: true,
          useErrorDialogs: useErrorDialogs,
        ),
      );
      return isAuthenticated;
    } on Exception catch (e) {
      print('Error during biometric authentication: $e');
      return false;
    }
  }

  // Enable fingerprint for faster login
  static Future<void> enableBiometricLogin(bool enable) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('biometricLoginEnabled', enable);

    // Store fingerprint preference
    if (enable) {
      await prefs.setString('biometricType', 'fingerprint');
      await prefs.setBool('requiresBiometric', true);
    } else {
      await prefs.setBool('requiresBiometric', false);
    }
  }

  // Check if biometric login is enabled
  static Future<bool> isBiometricLoginEnabled() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getBool('biometricLoginEnabled') ?? false;
  }

  // Get the stored biometric type
  static Future<String?> getBiometricType() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString('biometricType');
  }

  // Disable all biometric authentication
  static Future<void> disableBiometricAuth() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('biometricLoginEnabled');
    await prefs.remove('biometricType');
    await prefs.remove('requiresBiometric');
  }

  // Enhanced authentication with retry logic
  static Future<bool> authenticateWithRetry({
    required String localizedReason,
    int maxAttempts = 3,
  }) async {
    int attempts = 0;

    while (attempts < maxAttempts) {
      try {
        final isAuthenticated = await _localAuth.authenticate(
          localizedReason: localizedReason,
          options: const AuthenticationOptions(
            stickyAuth: true,
            biometricOnly: true,
            useErrorDialogs: true,
          ),
        );

        if (isAuthenticated) {
          return true;
        }
      } catch (e) {
        print('Authentication attempt $attempts failed: $e');
      }

      attempts++;

      if (attempts < maxAttempts) {
        await Future.delayed(const Duration(seconds: 1));
      }
    }

    return false;
  }
}

// ==================== FIREBASE AUTHENTICATION WITH BIOMETRIC ====================
// Add this function to your login screen

class BiometricFirebaseAuth {
  // Login with fingerprint and Firebase
  static Future<UserCredential?> loginWithBiometricAndFirebase({
    required String email,
    required String password,
    required BuildContext context,
  }) async {
    try {
      // First authenticate with biometric
      final canUseBiometric = await BiometricAuthService.canUseBiometrics();

      if (!canUseBiometric) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Biometric authentication not available'),
          ),
        );
        return null;
      }

      final isAuthenticatedBiometric =
          await BiometricAuthService.authenticateWithBiometric(
            localizedReason: 'Authenticate with your fingerprint to login',
          );

      if (!isAuthenticatedBiometric) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Biometric authentication failed')),
        );
        return null;
      }

      // Then authenticate with Firebase
      final userCredential = await FirebaseAuth.instance
          .signInWithEmailAndPassword(email: email, password: password);

      // Save biometric preference
      await BiometricAuthService.enableBiometricLogin(true);

      return userCredential;
    } on FirebaseAuthException catch (e) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Firebase Error: ${e.message}')));
      return null;
    } catch (e) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Error: $e')));
      return null;
    }
  }

  // Quick login with saved credentials using fingerprint
  static Future<bool> quickLoginWithBiometric() async {
    try {
      final isBiometricEnabled =
          await BiometricAuthService.isBiometricLoginEnabled();

      if (!isBiometricEnabled) {
        return false;
      }

      final isAuthenticated =
          await BiometricAuthService.authenticateWithBiometric(
            localizedReason: 'Verify your fingerprint to login',
          );

      return isAuthenticated;
    } catch (e) {
      print('Quick login error: $e');
      return false;
    }
  }
}

// ==================== FIREBASE SECURITY RULES ====================
// Firestore Security Rules to use with fingerprint auth
/*

rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // User authentication check
    match /users/{userId} {
      allow read, write: if request.auth.uid == userId;
      
      // Timer data - real-time sync
      match /timer/{document=**} {
        allow read, write: if request.auth.uid == userId;
      }
      
      // Tasks - real-time sync
      match /tasks/{document=**} {
        allow read, write: if request.auth.uid == userId;
      }
      
      // Schedule - real-time sync
      match /schedule/{document=**} {
        allow read, write: if request.auth.uid == userId;
      }
      
      // Settings
      match /settings/{document=**} {
        allow read, write: if request.auth.uid == userId;
      }
    }
  }
}

*/

// ==================== FIREBASE AUTHENTICATION RULES ====================
// Firebase Authentication Rules for Enhanced Security

/*

// Enable MFA (Multi-Factor Authentication)
// Set in Firebase Console -> Authentication -> Settings
{
  "MFAConfig": {
    "state": "ENABLED"
  }
}

// For biometric + password combination:
{
  "passwordPolicy": {
    "enforceStrongPassword": true,
    "enablePasswordRecovery": true
  },
  "biometricAuth": {
    "enableFingerprint": true,
    "enableFaceRecognition": false,
    "requireBiometricForSensitive": true
  }
}

*/

// ==================== ANDROID CONFIGURATION ====================
// Add to android/app/src/main/AndroidManifest.xml

/*
<uses-permission android:name="android.permission.USE_FINGERPRINT" />
<uses-permission android:name="android.permission.USE_BIOMETRIC" />
</uses-permission>

<!-- For targetSDK 31+ -->
<uses-permission android:name="android.permission.USE_BIOMETRIC_INTERNAL" />

*/

// ==================== iOS CONFIGURATION ====================
// Add to ios/Runner/Info.plist

/*
<key>NSFaceIDUsageDescription</key>
<string>We need access to your Face ID to authenticate you securely</string>
<key>NSBiometricsUsageDescription</key>
<string>We need access to your biometrics for authentication</string>

*/

// ==================== INTEGRATION EXAMPLE ====================
// How to use in your Login Screen

/*

class LoginScreenWithFingerprint extends StatefulWidget {
  @override
  _LoginScreenWithFingerprintState createState() => _LoginScreenWithFingerprintState();
}

class _LoginScreenWithFingerprintState extends State<LoginScreenWithFingerprint> {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _checkBiometricLogin();
  }

  Future<void> _checkBiometricLogin() async {
    // Auto-trigger fingerprint prompt if available
    final isBiometricAvailable = await BiometricAuthService.canUseBiometrics();
    final isBiometricEnabled = await BiometricAuthService.isBiometricLoginEnabled();

    if (isBiometricAvailable && isBiometricEnabled) {
      final success = await BiometricAuthService.authenticateWithBiometric(
        localizedReason: 'Authenticate with your fingerprint',
      );

      if (success && mounted) {
        // Navigate to home
        Navigator.pushReplacementNamed(context, '/home');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SingleChildScrollView(
        child: Column(
          children: [
            // Email field
            TextField(
              controller: _emailController,
              decoration: const InputDecoration(
                hintText: 'Email',
                prefixIcon: Icon(Icons.email),
              ),
            ),
            const SizedBox(height: 16),
            // Password field
            TextField(
              controller: _passwordController,
              obscureText: true,
              decoration: const InputDecoration(
                hintText: 'Password',
                prefixIcon: Icon(Icons.lock),
              ),
            ),
            const SizedBox(height: 24),
            // Standard login button
            ElevatedButton(
              onPressed: () async {
                // Standard login
                final userCredential = await FirebaseAuth.instance.signInWithEmailAndPassword(
                  email: _emailController.text,
                  password: _passwordController.text,
                );
                if (mounted && userCredential.user != null) {
                  Navigator.pushReplacementNamed(context, '/home');
                }
              },
              child: const Text('Login'),
            ),
            const SizedBox(height: 16),
            // Biometric login button
            ElevatedButton.icon(
              onPressed: () async {
                final userCredential = await BiometricFirebaseAuth.loginWithBiometricAndFirebase(
                  email: _emailController.text,
                  password: _passwordController.text,
                  context: context,
                );
                if (mounted && userCredential?.user != null) {
                  Navigator.pushReplacementNamed(context, '/home');
                }
              },
              icon: const Icon(Icons.fingerprint),
              label: const Text('Login with Fingerprint'),
            ),
          ],
        ),
      ),
    );
  }
}

*/

// ==================== COMMON ERRORS & SOLUTIONS ====================
/*

1. "PlatformException: LOCK_SCREEN_DISABLED"
   Solution: Device requires lock screen enabled for biometric auth
   - Ensure device has fingerprint enrolled
   - Enable secure lock screen on device

2. "PlatformException: NOT_AVAILABLE"
   Solution: Biometric hardware not available
   - Check device has fingerprint sensor
   - Check permissions are granted

3. "PlatformException: UNAVAILABLE"
   Solution: Biometric database is not available on device
   - Enroll fingerprint in device settings
   - Restart app

4. Authentication keeps failing
   Solution: 
   - Ensure all permissions granted
   - Check manifest file has permissions
   - Test with device fingerprint settings first

*/
