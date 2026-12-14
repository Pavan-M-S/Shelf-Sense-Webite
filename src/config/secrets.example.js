// Tracked template file — copy this to `src/config/secrets.local.js` for local development.
// NEVER put real credentials or passcodes into `secrets.example.js`.

export const ADMIN_CONFIG = {
  passcode: "CHANGE_ME_LOCAL_PASSCODE",
  sessionTimeoutMinutes: 60,
};

export const FIREBASE_CONFIG = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project.firebasestorage.app",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:0000000000000000000000",
  measurementId: "G-XXXXXXXXXX",
};
