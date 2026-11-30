# Pilot checklist (first real venue)

## Before you visit
- [ ] Create the venue in /admin/restaurants; create the owner login. Give the owner their password in person.
- [ ] Enter the real menu (categories, items, photos, options). Photos: any size, the app shrinks them.
- [ ] Set branding (logo, colour, font). Check the customer page on your own phone.
- [ ] Add tables (T1, T2...). Download the A6 PDF cards and print them. Laminate if possible.
- [ ] Scan 2 printed cards with an iPhone and an Android phone (the app's 4-module quiet zone should scan fine; confirm it).
- [ ] Open https://menu-app-osaidzaghas-projects.vercel.app/login on the venue's staff tablet; add it to the home screen.
- [ ] On the tablet: Orders board > "Tap to start", turn volume up, confirm the chime is audible over venue noise. Keep the screen on and the tablet charging.
- [ ] Confirm venue Wi-Fi/4G works at the tablet's spot.

## On the first day
- [ ] Place 2-3 real orders yourself from different tables; check status changes reach the phone.
- [ ] Test "Call waiter" and "Request bill".
- [ ] Test Pause ordering and Availability toggles with staff.
- [ ] Teach staff: tap order > Preparing > Ready > Served; undo is available for 10 s.

## Fallbacks and risks
- [ ] If the tablet is offline: the board shows "Reconnecting..." and refetches on reconnect. Staff should also watch for it.
- [ ] Keep a paper pad as backup for the first week.
- [ ] Supabase free tier: no automatic backups. Decide: upgrade to Pro before charging, or export data weekly.
- [ ] Custom domain (shorter QR URLs, venue trust) before printing final cards. Reprint cards if the domain changes.
- [ ] Decide pilot terms: free period, then monthly price.
- [ ] After a week: collect feedback (missed orders, confusing screens, sound issues).
