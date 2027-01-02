importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyAm5WqgIeNvNOnjVNaUUZXakAM-HduJdMw",
  authDomain: "mettur-meatbox.firebaseapp.com",
  projectId: "mettur-meatbox",
  storageBucket: "mettur-meatbox.firebasestorage.app",
  messagingSenderId: "29724589590",
  appId: "1:29724589590:web:8c6e7c15ac9947d0153f37"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || 'Mettur MeatBox';
  const options = {
    body: payload.notification?.body || '',
    icon: './logo.webp',
    badge: './logo.webp',
    data: { url: payload.data?.url || 'https://metturmeatbox.in/' }
  };
  self.registration.showNotification(title, options);
});
