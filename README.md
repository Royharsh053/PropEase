# PropEase

I started PropEase after thinking about how I’d manage rent and electricity for floors rented out at home. Every month, the renter and landlord need to agree on a sub-meter reading, work out the electricity charge, and keep track of payment. I wanted to bring those steps into one place.

## What works today

- Landlord and renter dashboards with bill history, meter readings, and payment status.
- A monthly workflow for scheduling meter photos and reviewing submissions.
- Rent and electricity bills that both roles can view and download as PDFs.
- Payment screenshot reading that fills in the amount, UTR, date, and time. The landlord reviews the proof and confirms the payment.

PropEase is in development. The current preview uses sample accounts and data. Changes and uploads stay in the browser until refresh. The next step is connecting real sign-in and saving properties, units, and tenancies in Supabase.

## Run locally

```bash
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Use the **Preview as** menu to switch between the landlord and renter dashboards.

## Stack

Next.js, React, TypeScript, and CSS. Tesseract.js reads screenshots in the browser, `pdf-lib` generates bills, and the Supabase migration defines the initial database tables.
