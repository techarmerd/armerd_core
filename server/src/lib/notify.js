// Notification boundary. Replace console output with email (Postmark/SES), SMS (Twilio) or push (Expo).
export function notify(to, message) {
  if (!to) return;
  console.log(`[notify] ${to}: ${message}`);
}
