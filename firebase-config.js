/* הגדרות Firebase לסנכרון אוטומטי בין מכשירים.
   הערכים האלה לא סודיים – הם נועדו להופיע באתר. ההגנה על הנתונים היא בכללי Firestore
   (כל משתמשת קוראת וכותבת רק את המסמך שלה: users/{uid}).
   אם מחליפים ל-null – האתר עובד כרגיל, עם שמירה במכשיר וסנכרון ידני בקוד. */
window.FB_CONFIG = {
  apiKey: "AIzaSyAO6i6OaLcVCCE9gDADTbgIVxWGitQwdbo",
  authDomain: "noa-mikraot.firebaseapp.com",
  projectId: "noa-mikraot",
  storageBucket: "noa-mikraot.firebasestorage.app",
  messagingSenderId: "230869439874",
  appId: "1:230869439874:web:ec7d48bc8ad8d06bf16b9b"
};
